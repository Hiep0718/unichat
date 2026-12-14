import { describe, expect, it } from 'vitest';

import { formatDayAndTime } from './format-time';

/** Local times throughout: the day is the reader's, not UTC's. */
const at = (...parts: [number, number, number, number, number]) => new Date(...parts).toISOString();

describe('formatDayAndTime', () => {
  const now = new Date(2026, 11, 14, 0, 10);

  it('should name today and yesterday', () => {
    expect(formatDayAndTime(at(2026, 11, 14, 0, 3), now)).toBe('Hôm nay, 00:03');
    expect(formatDayAndTime(at(2026, 11, 13, 0, 5), now)).toBe('Hôm qua, 00:05');
  });

  it('should go by the calendar, so a call minutes before midnight was yesterday', () => {
    expect(formatDayAndTime(at(2026, 11, 13, 23, 55), now)).toBe('Hôm qua, 23:55');
  });

  it('should give the date of anything older', () => {
    expect(formatDayAndTime(at(2026, 11, 12, 23, 59), now)).toBe('12/12/2026, 23:59');
    expect(formatDayAndTime(at(2025, 0, 3, 7, 5), now)).toBe('03/01/2025, 07:05');
  });

  it('should give the date when the reader\'s clock runs behind the server', () => {
    expect(formatDayAndTime(at(2026, 11, 15, 8, 0), now)).toBe('15/12/2026, 08:00');
  });
});
