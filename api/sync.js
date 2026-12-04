import { Redis } from '@upstash/redis';
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const kv = Redis.fromEnv();
const pbkdf2 = promisify(crypto.pbkdf2);

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const PBKDF2_ITERATIONS = 210000; // OWASP guidance for PBKDF2-HMAC-SHA512
const LEGACY_ITERATIONS = 1000; // records created before iteration counts were stored
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days, sliding
const MAX_BODY_CHARS = 1_000_000;
const LIMITS = { tasks: 2000, completedTasks: 5000, buckets: 50, focusLog: 1000 };
const DEFAULT_BUCKETS = ['Project', 'Firm Initiative', 'Personal'];
const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const parse = (raw) => {
  if (raw == null) return null;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex'), iter = PBKDF2_ITERATIONS) {
  const hash = (await pbkdf2(password, salt, iter, 64, 'sha512')).toString('hex');
  return { salt, hash, iter };
}

const safeEqualHex = (a, b) => {
  const bufA = Buffer.from(String(a), 'hex');
  const bufB = Buffer.from(String(b), 'hex');
  return bufA.length === bufB.length && bufA.length > 0 && crypto.timingSafeEqual(bufA, bufB);
};

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const sessionKey = (token) => `pomo_session:${sha256(token)}`;
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

// Fixed-window counter. Returns true when the caller is over the limit.
async function overLimit(key, max, windowSeconds) {
  const count = await kv.incr(key);
  if (count === 1) await kv.expire(key, windowSeconds);
  return count > max;
}

const isString = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

function validateCredentials(body, { strict }) {
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password.trim() : '';
  if (!username || !password) return { error: 'Missing inputs' };
  if (password.length > 128) return { error: 'Password is too long' };
  if (strict) {
    if (!USERNAME_RE.test(username)) return { error: 'Username must be 3-32 characters: letters, numbers, . _ -' };
    if (password.length < 8) return { error: 'Password must be at least 8 characters' };
  }
  return { username, password };
}

function validateTask(t) {
  return (
    t && typeof t === 'object' &&
    isString(t.text, 500) &&
    (t.id === undefined || isString(String(t.id), 64)) &&
    (t.bucket === undefined || typeof t.bucket === 'string') &&
    (t.priority === undefined || ['High', 'Medium', 'Low'].includes(t.priority))
  );
}

function validatePayload(body) {
  if (!body || typeof body !== 'object') return 'Invalid payload';
  for (const key of ['tasks', 'completedTasks', 'buckets', 'focusLog']) {
    if (!Array.isArray(body[key])) return `${key} must be an array`;
    if (body[key].length > LIMITS[key]) return `${key} exceeds the limit of ${LIMITS[key]}`;
  }
  if (!body.tasks.every(validateTask) || !body.completedTasks.every(validateTask)) return 'Invalid task entry';
  if (!body.buckets.every((b) => isString(b, 60))) return 'Invalid category entry';
  if (body.buckets.length === 0) return 'At least one category is required';
  if (body.preferences != null && (typeof body.preferences !== 'object' || Array.isArray(body.preferences))) {
    return 'Invalid preferences';
  }
  if (JSON.stringify(body).length > MAX_BODY_CHARS) return 'Payload too large';
  return null;
}

// Loads the user's data document, falling back to the legacy per-field keys.
async function loadUserData(user) {
  const doc = parse(await kv.get(`pomo_data:${user}`));
  if (doc) return { ...doc, version: doc.version || 0 };
  const [tasks, completed, buckets] = await Promise.all([
    kv.get(`pomo_tasks:${user}`),
    kv.get(`pomo_completed:${user}`),
    kv.get(`pomo_buckets:${user}`),
  ]);
  return {
    tasks: parse(tasks) || [],
    completedTasks: parse(completed) || [],
    buckets: parse(buckets) || DEFAULT_BUCKETS,
    preferences: {},
    focusLog: [],
    version: 0,
  };
}

async function authenticate(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || token.length > 200) return null;
  const key = sessionKey(token);
  const user = await kv.get(key);
  if (!user) return null;
  await kv.expire(key, SESSION_TTL_SECONDS); // sliding expiry
  return { user: String(user), token };
}

async function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  await kv.set(sessionKey(token), user, { ex: SESSION_TTL_SECONDS });
  return token;
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------
export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const method = request.method;
  const action = request.headers['x-action'];
  const body = request.body && typeof request.body === 'object' ? request.body : {};

  try {
    // ---------------- SIGN UP ----------------
    if (method === 'POST' && action === 'signup') {
      if (await overLimit(`pomo_rl:signup:${clientIp(request)}`, 10, 3600)) {
        return response.status(429).json({ error: 'Too many sign-ups. Try again later.' });
      }
      const creds = validateCredentials(body, { strict: true });
      if (creds.error) return response.status(400).json({ error: creds.error });

      const { salt, hash, iter } = await hashPassword(creds.password);
      // NX makes the claim atomic, so two concurrent sign-ups cannot both win.
      const created = await kv.set(`pomo_user:${creds.username}`, { salt, hash, iter }, { nx: true });
      if (!created) return response.status(409).json({ error: 'Username already taken' });

      const token = await createSession(creds.username);
      return response.status(200).json({ success: true, token, username: creds.username });
    }

    // ---------------- LOG IN ----------------
    if (method === 'POST' && action === 'login') {
      const creds = validateCredentials(body, { strict: false });
      if (creds.error) return response.status(400).json({ error: creds.error });

      const limitKey = `pomo_rl:login:${clientIp(request)}:${creds.username}`;
      if (await overLimit(limitKey, 10, 900)) {
        return response.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
      }

      const record = parse(await kv.get(`pomo_user:${creds.username}`));
      if (!record) {
        await hashPassword(creds.password, 'unknown-user-salt'); // equalise timing with real users
        return response.status(401).json({ error: 'Invalid credentials' });
      }

      const iter = record.iter || LEGACY_ITERATIONS;
      const attempt = await hashPassword(creds.password, record.salt, iter);
      if (!safeEqualHex(attempt.hash, record.hash)) {
        return response.status(401).json({ error: 'Invalid credentials' });
      }

      if (iter < PBKDF2_ITERATIONS) {
        const upgraded = await hashPassword(creds.password); // transparently re-hash with current settings
        await kv.set(`pomo_user:${creds.username}`, upgraded);
      }

      await kv.del(limitKey);
      const token = await createSession(creds.username);
      return response.status(200).json({ success: true, token, username: creds.username });
    }

    // ---------------- Everything below needs a session ----------------
    const session = await authenticate(request);
    if (!session) return response.status(401).json({ error: 'Session expired. Please sign in again.' });

    // ---------------- LOG OUT ----------------
    if (method === 'POST' && action === 'logout') {
      await kv.del(sessionKey(session.token));
      return response.status(200).json({ success: true });
    }

    // ---------------- SAVE ----------------
    if (method === 'POST') {
      const problem = validatePayload(body);
      if (problem) return response.status(400).json({ error: problem });

      const current = await loadUserData(session.user);
      const base = Number.isInteger(body.baseVersion) ? body.baseVersion : -1;
      if (base !== current.version) {
        // Another device saved since this client last loaded: hand back the latest.
        return response.status(409).json({ error: 'Version conflict', data: current });
      }

      const next = {
        tasks: body.tasks,
        completedTasks: body.completedTasks,
        buckets: body.buckets,
        preferences: body.preferences || {},
        focusLog: body.focusLog,
        version: current.version + 1,
      };
      await kv.set(`pomo_data:${session.user}`, next);
      return response.status(200).json({ success: true, version: next.version });
    }

    // ---------------- LOAD ----------------
    if (method === 'GET') {
      return response.status(200).json(await loadUserData(session.user));
    }

    return response.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('sync handler error:', err);
    return response.status(500).json({ error: 'Server error' });
  }
}
