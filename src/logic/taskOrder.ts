import type { Task, TaskPriority } from '../types/task';

// Written out on purpose: sorted as text, "low" would go before "medium"
const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

type Sortable = Pick<Task, 'status' | 'due_date' | 'priority' | 'completed_at'>;

// Compared as instants, not text: completed_at may end in Z or +00:00
const finishedAt = (t: Sortable) =>
  t.completed_at ? Date.parse(t.completed_at) : 0;

/**
 * What to work on next goes first: the closest due date, then the highest
 * priority. Tasks without a date go after the dated ones. Done tasks go last,
 * the most recently finished first. Ties keep the order they came in.
 */
export function compareTasks(a: Sortable, b: Sortable): number {
  const aDone = a.status === 'done';
  const bDone = b.status === 'done';
  if (aDone !== bDone) return aDone ? 1 : -1;

  // Most recently finished first
  if (aDone) return finishedAt(b) - finishedAt(a);

  if (a.due_date !== b.due_date) {
    if (a.due_date === null) return 1;
    if (b.due_date === null) return -1;
    // ISO dates sort as strings
    return a.due_date < b.due_date ? -1 : 1;
  }

  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
}
