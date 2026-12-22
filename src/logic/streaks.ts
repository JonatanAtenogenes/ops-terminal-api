import { daysBetween } from '../lib/dates';

export interface StreakResult {
  current: number;
  longest: number;
}

// checkInDates and today are calendar days (YYYY-MM-DD) in the user's time zone
export function calculateStreaks(
  checkInDates: string[],
  today: string,
): StreakResult {
  if (checkInDates.length === 0) {
    return { current: 0, longest: 0 };
  }

  // ISO dates sort chronologically as plain strings
  const dates = Array.from(new Set(checkInDates)).sort();

  let longest = 1;
  let running = 1;

  for (let i = 1; i < dates.length; i++) {
    if (daysBetween(dates[i - 1], dates[i]) === 1) {
      running++;
    } else {
      longest = Math.max(longest, running);
      running = 1;
    }
  }

  longest = Math.max(longest, running);

  // Yesterday still counts: the day is not over yet
  const gapToToday = daysBetween(dates[dates.length - 1], today);
  if (gapToToday > 1) {
    return { current: 0, longest };
  }

  // After the loop, running holds the length of the last consecutive run
  return { current: running, longest };
}
