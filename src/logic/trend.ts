import { daysBetween, toLocalDate } from '../lib/dates';
import type { Task } from '../types/task';

export interface TrendResult {
  on_time_percentage: number | null;
  average_delay_days: number | null;
  evaluated_count: number; // done + due_date
}

type EvaluableTask = Task & { due_date: string; completed_at: string };

export function calculateTrend(tasks: Task[], timeZone: string): TrendResult {
  const evaluable = tasks.filter(
    (t): t is EvaluableTask =>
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
  const delays: number[] = [];

  for (const task of evaluable) {
    // Compare calendar days: finishing at any hour of the due date counts as on time
    const completedOn = toLocalDate(new Date(task.completed_at), timeZone);
    const delay = daysBetween(task.due_date, completedOn);

    if (delay <= 0) {
      onTimeCount++;
    } else {
      delays.push(delay);
    }
  }

  const onTimePercentage = Math.round((onTimeCount / evaluable.length) * 100);
  const averageDelayDays =
    delays.length === 0
      ? null
      : Math.round((delays.reduce((a, b) => a + b, 0) / delays.length) * 10) /
        10;

  return {
    on_time_percentage: onTimePercentage,
    average_delay_days: averageDelayDays,
    evaluated_count: evaluable.length,
  };
}
