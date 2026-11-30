import { describe, expect, it } from 'vitest';

import {
  formatAdminDurationMs,
  formatAdminPercent,
  formatAdminTimestamp,
  formatAuditActor,
} from './admin-format';

describe('adminFormat', () => {
  it('should round noisy floating-point percentages to at most two decimals', () => {
    expect(formatAdminPercent(42.16867469879518)).toBe('42.17%');
    expect(formatAdminPercent(100)).toBe('100%');
    expect(formatAdminPercent(null)).toBe('—');
  });

  it('should convert multi-second durations from milliseconds to seconds', () => {
    expect(formatAdminDurationMs(77200.742)).toBe('77.20 s');
    expect(formatAdminDurationMs(136535.358)).toBe('136.54 s');
    expect(formatAdminDurationMs(245.4)).toBe('245 ms');
    expect(formatAdminDurationMs(null)).toBe('—');
  });

  it('should parse nanosecond ISO timestamps without leaking raw fractional digits', () => {
    const formatted = formatAdminTimestamp('2026-11-28T11:12:53.687900699Z');
    expect(formatted).not.toContain('687900699');
    expect(formatAdminTimestamp(null)).toBe('—');
  });

  it('should format audit actors using display name and email before falling back to UUID', () => {
    expect(
      formatAuditActor({
        actorId: '019f7559-da92-7140-8d83-3214b74f88de',
        actorDisplayName: 'Hiệp Nguyễn',
        actorEmail: 'taolahieptqn122@gmail.com',
      }),
    ).toBe('Hiệp Nguyễn (taolahieptqn122@gmail.com)');

    expect(formatAuditActor({ actorId: null })).toBe('Ẩn danh');
  });
});

