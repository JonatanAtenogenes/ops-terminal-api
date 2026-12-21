import type { Task } from '../types/task';

export interface ProgressResult {
	completed: number;
	pending: number;
	total: number;
	percentage: number; // 0 - 100
}

export function calculateProgress(task: Task[]): ProgressResult {
	const completed = task.filter((t) => t.status === 'done').length;
	const total = task.length;
	const pending = total - completed;
	const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

	return { completed, total, pending, percentage };
}
