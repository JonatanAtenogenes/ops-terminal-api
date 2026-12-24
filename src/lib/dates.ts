const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Calendar day (YYYY-MM-DD) of an instant as seen in the given IANA time zone
export function toLocalDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function todayIn(timeZone: string, now: Date = new Date()): string {
  return toLocalDate(now, timeZone);
}

// Whole days from calendar day a to b (both YYYY-MM-DD); negative when b is before a
export function daysBetween(a: string, b: string): number {
  // Date-only ISO strings parse as UTC midnight, so UTC works as a neutral calendar here
  return Math.round((Date.parse(b) - Date.parse(a)) / MS_PER_DAY);
}

// Calendar day that is `amount` days after (or before, if negative) the given day
export function addDays(day: string, amount: number): string {
  return new Date(Date.parse(day) + amount * MS_PER_DAY).toISOString().slice(0, 10);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}
