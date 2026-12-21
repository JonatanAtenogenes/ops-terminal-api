import type { Insert, Row } from './app-database';

export type { TaskPriority, TaskStatus } from './app-database';

export type Task = Row<'tasks'>;

// Only the fields a client may provide when creating a task
export type NewTask = Pick<
  Insert<'tasks'>,
  'project_id' | 'title' | 'priority' | 'due_date'
>;
