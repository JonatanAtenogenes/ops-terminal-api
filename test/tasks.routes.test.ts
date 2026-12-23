import { describe, it, expect } from 'vitest';
import type { Project } from '../src/types/project';
import type { Task } from '../src/types/task';
import { createTestApp, fakeRepositories } from './fakes';
import { todayIn } from '../src/lib/dates';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const TASK_ID = '33333333-3333-4333-8333-333333333333';
const MISSING_ID = '22222222-2222-4222-8222-222222222222';
const TZ = { 'X-Timezone': 'America/Mexico_City' };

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

function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json', ...TZ },
    body: JSON.stringify(body),
  };
}

describe('GET /projects/:id/tasks', () => {
  it('lists the tasks of the project that are not deleted', async () => {
    const app = createTestApp(
      fakeRepositories({
        projects: [makeProject()],
        tasks: [
          makeTask(),
          makeTask({
            id: MISSING_ID,
            title: 'Old',
            deleted_at: '2026-07-02T00:00:00.000Z',
          }),
        ],
      }),
    );

    const res = await app.request(`/projects/${PROJECT_ID}/tasks`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0].title).toBe('Connect Supabase');
  });

  it('answers 404 PROJECT_NOT_FOUND for an unknown project', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(`/projects/${MISSING_ID}/tasks`);

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});

describe('POST /projects/:id/tasks', () => {
  it('creates a task with medium priority by default', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/tasks`,
      jsonRequest('POST', { title: 'Write tests' }),
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toMatchObject({
      project_id: PROJECT_ID,
      title: 'Write tests',
      status: 'todo',
      priority: 'medium',
    });
  });

  it('rejects a priority outside the allowed values', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/tasks`,
      jsonRequest('POST', { title: 'Write tests', priority: 'urgent' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 404 when the project does not exist', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      `/projects/${MISSING_ID}/tasks`,
      jsonRequest('POST', { title: 'Write tests' }),
    );

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});

describe('POST /tasks/:id/complete', () => {
  it('marks the task as done and logs today’s check-in for its project', async () => {
    const repos = fakeRepositories({
      projects: [makeProject()],
      tasks: [makeTask()],
    });
    const app = createTestApp(repos);

    const res = await app.request(`/tasks/${TASK_ID}/complete`, {
      method: 'POST',
      headers: TZ,
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.task).toMatchObject({ id: TASK_ID, status: 'done' });
    expect(body.task.completed_at).not.toBeNull();
    expect(body.check_in).toMatchObject({ project_id: PROJECT_ID });
    expect(await repos.checkIns.listByProject(PROJECT_ID)).toHaveLength(1);
  });

  it('keeps one check-in per day when two tasks are completed', async () => {
    const otherTaskId = '44444444-4444-4444-8444-444444444444';
    const repos = fakeRepositories({
      projects: [makeProject()],
      tasks: [makeTask(), makeTask({ id: otherTaskId, title: 'Second task' })],
    });
    const app = createTestApp(repos);

    await app.request(`/tasks/${TASK_ID}/complete`, {
      method: 'POST',
      headers: TZ,
    });
    await app.request(`/tasks/${otherTaskId}/complete`, {
      method: 'POST',
      headers: TZ,
    });

    expect(await repos.checkIns.listByProject(PROJECT_ID)).toHaveLength(1);
  });

  it('answers 409 TASK_ALREADY_DONE for a task that is already done', async () => {
    const app = createTestApp(
      fakeRepositories({
        projects: [makeProject()],
        tasks: [
          makeTask({
            status: 'done',
            completed_at: '2026-07-10T00:00:00.000Z',
          }),
        ],
      }),
    );

    const res = await app.request(`/tasks/${TASK_ID}/complete`, {
      method: 'POST',
      headers: TZ,
    });

    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('TASK_ALREADY_DONE');
  });

  it('answers 404 TASK_NOT_FOUND for an unknown task', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(`/tasks/${MISSING_ID}/complete`, {
      method: 'POST',
      headers: TZ,
    });

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('TASK_NOT_FOUND');
  });
});

describe('DELETE /tasks/:id', () => {
  it('soft deletes the task and answers 204', async () => {
    const repos = fakeRepositories({
      projects: [makeProject()],
      tasks: [makeTask()],
    });
    const app = createTestApp(repos);

    const res = await app.request(`/tasks/${TASK_ID}`, { method: 'DELETE' });

    expect(res.status).toBe(204);
    expect(await repos.tasks.listByProject(PROJECT_ID)).toEqual([]);
  });

  it('answers 404 for an unknown task', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(`/tasks/${MISSING_ID}`, { method: 'DELETE' });

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('TASK_NOT_FOUND');
  });
});

describe('POST /projects/:id/check-ins', () => {
  it('logs a check-in with a note', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/check-ins`,
      jsonRequest('POST', { note: 'Worked on the parser' }),
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      project_id: PROJECT_ID,
      note: 'Worked on the parser',
    });
  });

  it('accepts an empty body for a check-in without a note', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/check-ins`,
      jsonRequest('POST', {}),
    );

    expect(res.status).toBe(201);
    expect((await res.json()).note).toBeNull();
  });

  it('answers 404 when the project does not exist', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      `/projects/${MISSING_ID}/check-ins`,
      jsonRequest('POST', {}),
    );

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});

describe('X-Timezone on routes that need "today"', () => {
  it('answers 400 INVALID_TIMEZONE when the header is missing', async () => {
    const app = createTestApp(
      fakeRepositories({ projects: [makeProject()], tasks: [makeTask()] }),
    );

    const res = await app.request(`/tasks/${TASK_ID}/complete`, {
      method: 'POST',
    });

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_TIMEZONE');
  });

  it('answers 400 INVALID_TIMEZONE for a zone that does not exist', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(`/projects/${PROJECT_ID}/check-ins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timezone': 'Mars/Base',
      },
      body: '{}',
    });

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_TIMEZONE');
  });

  it('stores the check-in under the local day of the given zone', async () => {
    const repos = fakeRepositories({ projects: [makeProject()] });
    const app = createTestApp(repos);

    const res = await app.request(`/projects/${PROJECT_ID}/check-ins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timezone': 'Pacific/Kiritimati',
      },
      body: '{}',
    });

    // UTC+14: the local day can differ from the UTC day, so compare with the zone's own today
    expect((await res.json()).date).toBe(todayIn('Pacific/Kiritimati'));
  });
});
