import { describe, it, expect } from 'vitest';
import {
  PROJECT_ID,
  MISSING_ID,
  makeProject,
  makeTask,
  makeCheckIn,
} from './builders';
import type { Project } from '../src/types/project';
import { createTestApp, fakeRepositories } from './fakes';
import { todayIn } from '../src/lib/dates';

const TZ = { 'X-Timezone': 'America/Mexico_City' };
const today = todayIn('America/Mexico_City');

describe('GET /projects/:id/status', () => {
  it('returns progress, trend and streaks in snake_case', async () => {
    const app = createTestApp(
      fakeRepositories({
        projects: [makeProject()],
        tasks: [
          makeTask({ id: 't1', status: 'done' }),
          makeTask({ id: 't2', status: 'todo' }),
        ],
        checkIns: [makeCheckIn({ date: today })],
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
    const app = createTestApp(fakeRepositories());

    const res = await app.request(`/projects/${MISSING_ID}/status`, {
      headers: TZ,
    });

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});

describe('GET /report', () => {
  it('returns an empty report when there are no projects', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request('/report', { headers: TZ });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      project_summaries: [],
      tasks_today: [],
      tasks_overdue: [],
    });
  });

  it('returns summaries and due tasks in snake_case, with project and task ids', async () => {
    const app = createTestApp(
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
        project_id: PROJECT_ID,
        project_name: 'Ops Terminal',
        task_id: 't1',
        task_title: 'Due today',
        priority: 'medium',
      },
    ]);
    expect(body.tasks_overdue).toEqual([
      expect.objectContaining({
        project_id: PROJECT_ID,
        task_id: 't2',
        task_title: 'Overdue',
        days_late: expect.any(Number),
      }),
    ]);
  });
});

describe('GET /report with paused and archived projects', () => {
  it('leaves paused and archived projects out of the report', async () => {
    const app = createTestApp(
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

describe('GET /projects/overview', () => {
  it('returns the active projects with their last 7 days in snake_case', async () => {
    const app = createTestApp(
      fakeRepositories({
        projects: [makeProject()],
        checkIns: [makeCheckIn({ date: today })],
      }),
    );

    const res = await app.request('/projects/overview', { headers: TZ });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      project: { id: PROJECT_ID },
      current_streak: 1,
      last_check_in: today,
    });
    expect(body[0].last_7_days).toHaveLength(7);
    expect(body[0].last_7_days[6]).toBe(true);
  });

  it('requires X-Timezone', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request('/projects/overview');

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_TIMEZONE');
  });
});

describe('X-Timezone on report routes', () => {
  it('answers 400 INVALID_TIMEZONE when the header is missing', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request('/report');

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_TIMEZONE');
  });
});
