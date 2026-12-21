export interface StreakResult {
	current: number;
	longest: number;
}

function toDateOnly(dateStr: string): Date {
	const d = new Date(dateStr);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysBetween(a: Date, b: Date): number {
	const msPerDay = 1000 * 60 * 60 * 24;
	return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function calculateStreaks(checkInDates: string[], today: Date = new Date()): StreakResult {
	if (checkInDates.length === 0) {
		return { current: 0, longest: 0 };
	}

	const uniqueDates = Array.from(new Set(checkInDates))
		.map(toDateOnly)
		.sort((a, b) => a.getTime() - b.getTime());

	let longest = 1;
	let running = 1;

	for (let i = 1; i < uniqueDates.length; i++) {
		const diff = daysBetween(uniqueDates[i - 1], uniqueDates[i]);
		if (diff === 1) {
			running++;
		} else {
			longest = Math.max(longest, running);
			running = 1;
		}
	}

	longest = Math.max(longest, running);

	const todayOnly = toDateOnly(today.toISOString());
	const lastDate = uniqueDates[uniqueDates.length - 1];
	const gapToToday = daysBetween(lastDate, todayOnly);

	if (gapToToday > 1) {
		return { current: 0, longest };
	}

	let current = 1;
	for (let i = uniqueDates.length - 1; i > 0; i--) {
		const diff = daysBetween(uniqueDates[i - 1], uniqueDates[i]);
		if (diff === 1) {
			current++;
		} else {
			break;
		}
	}

	return { current, longest };
}
