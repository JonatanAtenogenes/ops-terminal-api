import type { CheckIn } from '../src/types/checkIn';
import type { Project } from '../src/types/project';
import type { Task } from '../src/types/task';

// Shared test data: when the schema gains a column, only these builders change
export const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
export const MISSING_ID = '22222222-2222-4222-8222-222222222222';
export const TASK_ID = '33333333-3333-4333-8333-333333333333';

export function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: PROJECT_ID,
    name: 'Ops Terminal',
    description: null,
    status: 'active',
    start_date: '2026-07-01',
    due_date: null,
    next_step: null,
    next_step_at: null,
    deleted_at: null,
    created_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: TASK_ID,
    project_id: PROJECT_ID,
    title: 'Connect Supabase',
    status: 'todo',
    priority: 'medium',
    due_date: null,
    completed_at: null,
    deleted_at: null,
    created_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeCheckIn(overrides: Partial<CheckIn> = {}): CheckIn {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    project_id: PROJECT_ID,
    date: '2026-07-18',
    note: null,
    created_at: '2026-07-18T00:00:00.000Z',
    ...overrides,
  };
}
