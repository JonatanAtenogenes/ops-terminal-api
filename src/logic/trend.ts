import type { Task } from '../types/task';

export interface TrendResult {
  on_time_percentage: number | null;
  average_delay_days: number | null;
  evaluated_count: number; // done + due_date
}

export function calculateTrend(task: Task[]): TrendResult {
  const evaluable = task.filter(
    (t) =>
      t.status === 'done' && t.due_date !== null && t.completed_at !== null,
  );

  if (evaluable.length === 0) {
    return {
      on_time_percentage: null,
      average_delay_days: null,
      evaluated_count: 0,
    };
  }

  let onTimeCount = 0;
  const delayInDays: number[] = [];

  for (const task of evaluable) {
    const due = new Date(task.due_date as string);
    const completed = new Date(task.completed_at as string);
    const diffMs = completed.getTime() - due.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffDays <= 0) {
      onTimeCount++;
    } else {
      delayInDays.push(diffDays);
    }
  }

  const onTimePercentage = Math.round((onTimeCount / evaluable.length) * 100);
  const averageDelayDays =
    delayInDays.length === 0
      ? null
      : Math.round(
          (delayInDays.reduce((a, b) => a + b, 0) / delayInDays.length) * 10,
        ) / 10;

  return {
    on_time_percentage: onTimePercentage,
    average_delay_days: averageDelayDays,
    evaluated_count: evaluable.length,
  };
}
