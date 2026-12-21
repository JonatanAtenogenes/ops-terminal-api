import type { Insert, Row } from './app-database';

export type { ProjectStatus } from './app-database';

export type Project = Row<'projects'>;

// Only the fields a client may provide when creating a project
export type NewProject = Pick<
  Insert<'projects'>,
  'name' | 'description' | 'due_date'
>;
