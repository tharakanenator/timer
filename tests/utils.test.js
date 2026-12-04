import { describe, expect, it } from 'vitest';
import { formatTime, isOverdue, lastNDays, normalizeData, normalizeDate, reorder, toISODate, DEFAULT_PREFS } from '../src/utils';

describe('dates', () => {
  it('formats local dates as ISO without UTC shifting', () => {
    expect(toISODate(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
    expect(toISODate(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });

  it('normalizes ISO and legacy locale dates', () => {
    expect(normalizeDate('2026-03-09')).toBe('2026-03-09');
    expect(normalizeDate('3/9/2026')).toBe('2026-03-09');
    expect(normalizeDate('garbage')).toBeNull();
    expect(normalizeDate(undefined)).toBeNull();
  });

  it('lists the last n days oldest first, across a month boundary', () => {
    expect(lastNDays(3, new Date(2026, 2, 1))).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  });

  it('flags only past due dates as overdue', () => {
    expect(isOverdue('2026-12-03', '2026-12-04')).toBe(true);
    expect(isOverdue('2026-12-04', '2026-12-04')).toBe(false);
    expect(isOverdue('', '2026-12-04')).toBe(false);
  });
});

describe('formatTime', () => {
  it('pads minutes and seconds', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65)).toBe('01:05');
    expect(formatTime(25 * 60)).toBe('25:00');
  });
});

describe('reorder', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('moves an item to the target position', () => {
    expect(reorder(list, 'c', 'a').map((t) => t.id)).toEqual(['c', 'a', 'b']);
    expect(reorder(list, 'a', 'c').map((t) => t.id)).toEqual(['b', 'c', 'a']);
  });
  it('ignores unknown ids and no-ops', () => {
    expect(reorder(list, 'a', 'a')).toBe(list);
    expect(reorder(list, 'x', 'a')).toBe(list);
  });
});

describe('normalizeData', () => {
  it('fills defaults for missing or partial saves', () => {
    const out = normalizeData({ tasks: [{ id: '1' }], preferences: { focusLength: 50 } });
    expect(out.tasks).toHaveLength(1);
    expect(out.completedTasks).toEqual([]);
    expect(out.buckets.length).toBeGreaterThan(0);
    expect(out.preferences).toEqual({ ...DEFAULT_PREFS, focusLength: 50 });
    expect(out.focusLog).toEqual([]);
  });
  it('survives null', () => {
    expect(normalizeData(null).tasks).toEqual([]);
  });
});
