import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for Upstash Redis (JSON-serialises like the real client).
const store = new Map();
vi.mock('@upstash/redis', () => ({
  Redis: {
    fromEnv: () => ({
      get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null),
      set: async (k, v, opts = {}) => {
        if (opts.nx && store.has(k)) return null;
        store.set(k, JSON.stringify(v));
        return 'OK';
      },
      del: async (k) => store.delete(k),
      incr: async (k) => {
        const n = (store.has(k) ? JSON.parse(store.get(k)) : 0) + 1;
        store.set(k, JSON.stringify(n));
        return n;
      },
      expire: async () => 1,
    }),
  },
}));

const { default: handler } = await import('../api/sync.js');

const call = async ({ method = 'POST', headers = {}, body } = {}) => {
  const res = {
    statusCode: 0, payload: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(p) { this.payload = p; return this; },
  };
  await handler({ method, headers: { ...headers }, body, socket: { remoteAddress: '1.2.3.4' } }, res);
  return res;
};

const signup = (username = 'alice', password = 'correct horse') =>
  call({ headers: { 'x-action': 'signup' }, body: { username, password } });
const login = (username = 'alice', password = 'correct horse') =>
  call({ headers: { 'x-action': 'login' }, body: { username, password } });
const authed = (token, extra = {}) => ({ ...extra, headers: { authorization: `Bearer ${token}`, ...extra.headers } });

const doc = (over = {}) => ({
  tasks: [{ id: '1', text: 'write tests', priority: 'High', bucket: 'Project' }],
  completedTasks: [], buckets: ['Project'], focusLog: [], preferences: { focusLength: 30 }, baseVersion: 0, ...over,
});

beforeEach(() => store.clear());

describe('accounts', () => {
  it('signs up, returns a session token, and never stores the plain password', async () => {
    const res = await signup();
    expect(res.statusCode).toBe(200);
    expect(res.payload.token).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify([...store.values()])).not.toContain('correct horse');
  });

  it('rejects duplicate usernames, weak passwords and bad usernames', async () => {
    await signup();
    expect((await signup()).statusCode).toBe(409);
    expect((await signup('bob', 'short')).statusCode).toBe(400);
    expect((await signup('a', 'long enough pw')).statusCode).toBe(400);
    expect((await call({ headers: { 'x-action': 'signup' }, body: { username: 42, password: 'long enough pw' } })).statusCode).toBe(400);
  });

  it('logs in with the right password only', async () => {
    await signup();
    expect((await login()).statusCode).toBe(200);
    expect((await login('alice', 'wrong password')).statusCode).toBe(401);
    expect((await login('nobody', 'whatever1')).statusCode).toBe(401);
  });

  it('rate limits repeated failed logins', async () => {
    await signup();
    let last;
    for (let i = 0; i < 11; i++) last = await login('alice', `wrong-${i}`);
    expect(last.statusCode).toBe(429);
  });

  it('upgrades legacy 1000-iteration hashes on login', async () => {
    const { pbkdf2Sync } = await import('node:crypto');
    const salt = 'abcd';
    const hash = pbkdf2Sync('oldpassword', salt, 1000, 64, 'sha512').toString('hex');
    store.set('pomo_user:legacy', JSON.stringify({ salt, hash })); // no `iter` field
    expect((await login('legacy', 'oldpassword')).statusCode).toBe(200);
    expect(JSON.parse(store.get('pomo_user:legacy')).iter).toBeGreaterThan(1000);
    expect((await login('legacy', 'oldpassword')).statusCode).toBe(200);
  });
});

describe('data', () => {
  let token;
  beforeEach(async () => { token = (await signup()).payload.token; });

  it('requires a valid session', async () => {
    expect((await call({ method: 'GET' })).statusCode).toBe(401);
    expect((await call({ method: 'GET', ...authed('nope') })).statusCode).toBe(401);
  });

  it('saves and loads everything, including preferences', async () => {
    const save = await call({ ...authed(token), body: doc() });
    expect(save.statusCode).toBe(200);
    expect(save.payload.version).toBe(1);

    const load = await call({ method: 'GET', ...authed(token) });
    expect(load.payload.tasks[0].text).toBe('write tests');
    expect(load.payload.preferences.focusLength).toBe(30);
    expect(load.payload.version).toBe(1);
  });

  it('returns defaults for a brand-new account', async () => {
    const load = await call({ method: 'GET', ...authed(token) });
    expect(load.payload.tasks).toEqual([]);
    expect(load.payload.buckets).toContain('Personal');
    expect(load.payload.version).toBe(0);
  });

  it('rejects stale writes with 409 and returns the latest data', async () => {
    await call({ ...authed(token), body: doc() });
    const stale = await call({ ...authed(token), body: doc({ baseVersion: 0 }) });
    expect(stale.statusCode).toBe(409);
    expect(stale.payload.data.version).toBe(1);
  });

  it('validates payloads', async () => {
    expect((await call({ ...authed(token), body: doc({ tasks: 'nope' }) })).statusCode).toBe(400);
    expect((await call({ ...authed(token), body: doc({ tasks: [{ text: '' }] }) })).statusCode).toBe(400);
    expect((await call({ ...authed(token), body: doc({ buckets: [] }) })).statusCode).toBe(400);
    const big = Array.from({ length: 2001 }, (_, i) => ({ id: String(i), text: 'x' }));
    expect((await call({ ...authed(token), body: doc({ tasks: big }) })).statusCode).toBe(400);
  });

  it('keeps users isolated and logout revokes the session', async () => {
    await call({ ...authed(token), body: doc() });
    const other = (await signup('bob', 'another password')).payload.token;
    expect((await call({ method: 'GET', ...authed(other) })).payload.tasks).toEqual([]);

    expect((await call({ ...authed(token, { headers: { 'x-action': 'logout' } }), body: {} })).statusCode).toBe(200);
    expect((await call({ method: 'GET', ...authed(token) })).statusCode).toBe(401);
  });

  it('migrates legacy per-field keys on first load', async () => {
    store.set('pomo_tasks:alice', JSON.stringify([{ id: 'old', text: 'legacy task' }]));
    const load = await call({ method: 'GET', ...authed(token) });
    expect(load.payload.tasks[0].text).toBe('legacy task');
    expect(load.payload.version).toBe(0);
  });
});
