import type { Insert, Row } from './app-database';

export type CheckIn = Row<'check_ins'>;

export type NewCheckIn = Pick<
  Insert<'check_ins'>,
  'project_id' | 'date' | 'note'
>;
