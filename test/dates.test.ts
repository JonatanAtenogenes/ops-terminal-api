import { describe, it, expect } from 'vitest';
import {
  addDays,
  daysBetween,
  isValidTimeZone,
  todayIn,
  toLocalDate,
} from '../src/lib/dates';
import { calculateStreaks } from '../src/logic/streaks';

const MX = 'America/Mexico_City';

describe('toLocalDate / todayIn', () => {
  // 03:00 UTC on Nov 15 is still 21:00 on Nov 14 in Mexico City (UTC-6)
  const instant = new Date('2026-11-15T03:00:00Z');

  it('returns the calendar day in the given time zone', () => {
    expect(toLocalDate(instant, MX)).toBe('2026-11-14');
  });

  it('returns a different day for UTC at the same instant', () => {
    expect(todayIn('UTC', instant)).toBe('2026-11-15');
  });
});

describe('daysBetween', () => {
  it('counts whole days between two dates', () => {
    expect(daysBetween('2026-07-10', '2026-07-12')).toBe(2);
  });

  it('works across month boundaries', () => {
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
  });

  it('is negative when the second date is earlier', () => {
    expect(daysBetween('2026-07-12', '2026-07-10')).toBe(-2);
  });
});

describe('addDays', () => {
  it('moves forward and backward across month boundaries', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-12-23', -6)).toBe('2026-12-17');
  });
});

describe('isValidTimeZone', () => {
  it('accepts IANA time zones', () => {
    expect(isValidTimeZone(MX)).toBe(true);
  });

  it('rejects unknown time zones', () => {
    expect(isValidTimeZone('Mars/Base')).toBe(false);
  });
});

// The three cases reproduced with the web client in Toluca (design doc, section 7.2)
describe('night check-ins in Mexico City', () => {
  const sunday9am = new Date('2026-12-20T15:00:00Z');
  const sunday9pm = new Date('2026-12-21T03:00:00Z');
  const monday9am = new Date('2026-12-21T15:00:00Z');
  const monday10am = new Date('2026-12-21T16:00:00Z');

  it('Sunday 9 pm and Monday 9 am are two days, a streak of 2', () => {
    const days = [todayIn(MX, sunday9pm), todayIn(MX, monday9am)];

    expect(days).toEqual(['2026-12-20', '2026-12-21']);
    expect(calculateStreaks(days, todayIn(MX, monday9am)).current).toBe(2);
  });

  it('Sunday 9 am and Sunday 9 pm are the same day, a streak of 1', () => {
    const days = [todayIn(MX, sunday9am), todayIn(MX, sunday9pm)];

    expect(new Set(days).size).toBe(1);
    expect(calculateStreaks(days, todayIn(MX, sunday9pm)).current).toBe(1);
  });

  it('a Sunday check-in seen on Monday morning keeps a streak of 1', () => {
    const days = [todayIn(MX, sunday9am)];

    expect(calculateStreaks(days, todayIn(MX, monday10am)).current).toBe(1);
  });
});
