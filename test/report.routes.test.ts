import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app';
import type { CheckIn } from '../src/types/checkIn';
import type { Project } from '../src/types/project';
import type { Task } from '../src/types/task';
import { fakeRepositories } from './fakes';
import { todayIn } from '../src/lib/dates';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const MISSING_ID = '22222222-2222-4222-8222-222222222222';

const TZ = { 'X-Timezone': 'America/Mexico_City' };
const today = todayIn('America/Mexico_City');

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: PROJECT_ID,
    name: 'Ops Terminal',
    description: null,
    status: 'active',
    start_date: '2026-07-01',
    due_date: null,
    deleted_at: null,
    created_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: '33333333-3333-4333-8333-333333333333',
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

function makeCheckIn(overrides: Partial<CheckIn> = {}): CheckIn {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    project_id: PROJECT_ID,
    date: today,
    note: null,
    created_at: '',
    ...overrides,
  };
}

describe('GET /projects/:id/status', () => {
  it('returns progress, trend and streaks in snake_case', async () => {
    const app = createApp(
      fakeRepositories({
        projects: [makeProject()],
        tasks: [
          makeTask({ id: 't1', status: 'done' }),
          makeTask({ id: 't2', status: 'todo' }),
        ],
        checkIns: [makeCheckIn()],
      }),
    );

    const res = await app.request(`/projects/${PROJECT_ID}/status`, {
      headers: TZ,
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      project: { id: PROJECT_ID },
      completed: 1,
      pending: 1,
      percentage: 50,
      on_time_percentage: null,
      average_delay_days: null,
      current_streak: 1,
      longest_streak: 1,
    });
    expect(body).not.toHaveProperty('currentStreak');
  });

  it('answers 404 PROJECT_NOT_FOUND for an unknown project', async () => {
    const app = createApp(fakeRepositories());

    const res = await app.request(`/projects/${MISSING_ID}/status`, {
      headers: TZ,
    });

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});

describe('GET /report', () => {
  it('returns an empty report when there are no projects', async () => {
    const app = createApp(fakeRepositories());

    const res = await app.request('/report', { headers: TZ });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      project_summaries: [],
      tasks_today: [],
      tasks_overdue: [],
    });
  });

  it('returns summaries and due tasks in snake_case', async () => {
    const app = createApp(
      fakeRepositories({
        projects: [makeProject()],
        tasks: [
          makeTask({ id: 't1', title: 'Due today', due_date: today }),
          makeTask({ id: 't2', title: 'Overdue', due_date: '2026-01-01' }),
        ],
      }),
    );

    const res = await app.request('/report', { headers: TZ });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.project_summaries).toEqual([
      expect.objectContaining({ percentage: 0, current_streak: 0 }),
    ]);
    expect(body.tasks_today).toEqual([
      {
        project_name: 'Ops Terminal',
        task_title: 'Due today',
        priority: 'medium',
      },
    ]);
    expect(body.tasks_overdue).toEqual([
      expect.objectContaining({
        task_title: 'Overdue',
        days_late: expect.any(Number),
      }),
    ]);
  });
});

describe('GET /report with paused and archived projects', () => {
  it('leaves paused and archived projects out of the report', async () => {
    const app = createApp(
      fakeRepositories({
        projects: [
          makeProject(),
          makeProject({
            id: '66666666-6666-4666-8666-666666666666',
            name: 'Paused',
            status: 'paused',
          }),
          makeProject({
            id: '77777777-7777-4777-8777-777777777777',
            name: 'Archived',
            status: 'archived',
          }),
        ],
      }),
    );

    const res = await app.request('/report', { headers: TZ });
    const body = await res.json();

    expect(
      body.project_summaries.map((s: { project: Project }) => s.project.name),
    ).toEqual(['Ops Terminal']);
  });
});

describe('X-Timezone on report routes', () => {
  it('answers 400 INVALID_TIMEZONE when the header is missing', async () => {
    const app = createApp(fakeRepositories());

    const res = await app.request('/report');

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_TIMEZONE');
  });
});
