import type { Repositories } from '../repositories';
import type { CheckIn } from '../types/checkIn';
import type { Task } from '../types/task';
import { ApiError } from '../lib/errors';

export interface CompleteTaskResult {
  task: Task;
  check_in: CheckIn;
}

// Completing a task also logs that day's check-in for its project (rule carried over from the web executor)
export async function completeTask(
  repos: Repositories,
  taskId: string,
  today: string,
): Promise<CompleteTaskResult> {
  const existing = await repos.tasks.findById(taskId);
  if (!existing) {
    throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found.');
  }
  if (existing.status === 'done') {
    throw new ApiError(
      409,
      'TASK_ALREADY_DONE',
      `Task "${existing.title}" is already done.`,
    );
  }

  // complete() also refuses done tasks, so a second request racing this one gets null here
  const task = await repos.tasks.complete(taskId);
  if (!task) {
    throw new ApiError(
      409,
      'TASK_ALREADY_DONE',
      `Task "${existing.title}" is already done.`,
    );
  }

  const check_in = await repos.checkIns.upsert({
    project_id: task.project_id,
    date: today,
  });

  return { task, check_in };
}
