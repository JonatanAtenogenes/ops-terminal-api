import { describe, it, expect } from 'vitest';
import { calculateStreaks } from '../src/logic/streaks';

describe('calculateStreaks', () => {
  it('returns 0 and 0 with no check-ins', () => {
    const result = calculateStreaks([], '2026-07-18');
    expect(result).toEqual({ current: 0, longest: 0 });
  });

  it('a single day streak is 1 and 1', () => {
    const result = calculateStreaks(['2026-07-18'], '2026-07-18');
    expect(result).toEqual({ current: 1, longest: 1 });
  });

  it('simple consecutive streak up to today', () => {
    const dates = ['2026-07-15', '2026-07-16', '2026-07-17', '2026-07-18'];
    const result = calculateStreaks(dates, '2026-07-18');
    expect(result).toEqual({ current: 4, longest: 4 });
  });

  it('does not break the streak if the last check-in was yesterday', () => {
    const dates = ['2026-07-15', '2026-07-16', '2026-07-17'];
    const result = calculateStreaks(dates, '2026-07-18'); // today not logged yet
    expect(result.current).toBe(3);
  });

  it('breaks the current streak if the last check-in was 2+ days ago', () => {
    const dates = ['2026-07-10', '2026-07-11', '2026-07-12'];
    const result = calculateStreaks(dates, '2026-07-18');
    expect(result.current).toBe(0);
  });

  it('keeps the longest streak even when the current one is broken', () => {
    const dates = [
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-10',
    ];
    const result = calculateStreaks(dates, '2026-07-18');
    expect(result.longest).toBe(4);
    expect(result.current).toBe(0);
  });

  it('detects the longest streak in the middle of the history, not just at the end', () => {
    const dates = [
      '2026-07-01',
      '2026-07-02', // streak of 2
      '2026-07-05',
      '2026-07-06',
      '2026-07-07',
      '2026-07-08', // streak of 4 (the longest)
      '2026-07-17',
      '2026-07-18', // current streak of 2
    ];
    const result = calculateStreaks(dates, '2026-07-18');
    expect(result.longest).toBe(4);
    expect(result.current).toBe(2);
  });

  it('ignores duplicate dates', () => {
    const dates = ['2026-07-17', '2026-07-17', '2026-07-18'];
    const result = calculateStreaks(dates, '2026-07-18');
    expect(result.current).toBe(2);
    expect(result.longest).toBe(2);
  });

  it('does not assume input dates are already sorted', () => {
    const dates = ['2026-07-18', '2026-07-16', '2026-07-17'];
    const result = calculateStreaks(dates, '2026-07-18');
    expect(result.current).toBe(3);
  });
});
