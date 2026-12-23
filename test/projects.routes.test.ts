import { describe, it, expect } from 'vitest';
import { PROJECT_ID, MISSING_ID, makeProject } from './builders';
import type { Project } from '../src/types/project';
import { createTestApp, fakeRepositories } from './fakes';



function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

describe('GET /projects', () => {
  const PAUSED_ID = '44444444-4444-4444-8444-444444444444';

  function repositoriesWithMixedProjects() {
    return fakeRepositories({
      projects: [
        makeProject(),
        makeProject({ id: PAUSED_ID, name: 'Paused one', status: 'paused' }),
        makeProject({
          id: MISSING_ID,
          name: 'Old',
          deleted_at: '2026-07-02T00:00:00.000Z',
        }),
      ],
    });
  }

  it('lists every project that is not deleted, whatever its status', async () => {
    const app = createTestApp(repositoriesWithMixedProjects());

    const res = await app.request('/projects');
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.map((p: Project) => p.name)).toEqual([
      'Ops Terminal',
      'Paused one',
    ]);
  });

  it('filters by status when ?status is given', async () => {
    const app = createTestApp(repositoriesWithMixedProjects());

    const res = await app.request('/projects?status=paused');
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0].id).toBe(PAUSED_ID);
  });

  it('rejects a status filter outside the allowed values', async () => {
    const app = createTestApp(repositoriesWithMixedProjects());

    const res = await app.request('/projects?status=done');

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /projects', () => {
  it('creates a project and answers 201', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      '/projects',
      jsonRequest('POST', { name: 'SoundPulse', due_date: '2027-01-31' }),
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toMatchObject({
      name: 'SoundPulse',
      status: 'active',
      due_date: '2027-01-31',
    });
  });

  it('rejects a missing name with VALIDATION_ERROR', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      '/projects',
      jsonRequest('POST', { name: '   ' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a due date that is not YYYY-MM-DD', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      '/projects',
      jsonRequest('POST', { name: 'X', due_date: '31/01/2027' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 409 PROJECT_NAME_TAKEN when an active project has the same name', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      '/projects',
      jsonRequest('POST', { name: 'Ops Terminal' }),
    );

    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('PROJECT_NAME_TAKEN');
  });

  it('answers 400 when the body is not valid JSON', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request('/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ name: ',
    });

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH /projects/:id/status', () => {
  it('changes the status and returns the project', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/status`,
      jsonRequest('PATCH', { status: 'paused' }),
    );

    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe('paused');
  });

  it('rejects a status outside the allowed values', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/status`,
      jsonRequest('PATCH', { status: 'done' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 404 PROJECT_NOT_FOUND for an unknown id', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      `/projects/${MISSING_ID}/status`,
      jsonRequest('PATCH', { status: 'paused' }),
    );

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });

  it('rejects an id that is not a UUID before reaching the database', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      '/projects/abc/status',
      jsonRequest('PATCH', { status: 'paused' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH /projects/:id/next-step', () => {
  it('saves the note with the time it was written', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/next-step`,
      jsonRequest('PATCH', { next_step: '  Wire the overview screen  ' }),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.next_step).toBe('Wire the overview screen');
    expect(body.next_step_at).not.toBeNull();
  });

  it('clears the note and its timestamp with null', async () => {
    const app = createTestApp(
      fakeRepositories({
        projects: [makeProject({ next_step: 'Old note', next_step_at: '2026-12-01T00:00:00.000Z' })],
      }),
    );

    const res = await app.request(
      `/projects/${PROJECT_ID}/next-step`,
      jsonRequest('PATCH', { next_step: null }),
    );

    expect(await res.json()).toMatchObject({ next_step: null, next_step_at: null });
  });

  it('rejects an empty note; null is the way to clear it', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    const res = await app.request(
      `/projects/${PROJECT_ID}/next-step`,
      jsonRequest('PATCH', { next_step: '   ' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 404 PROJECT_NOT_FOUND for an unknown project', async () => {
    const app = createTestApp(fakeRepositories());

    const res = await app.request(
      `/projects/${MISSING_ID}/next-step`,
      jsonRequest('PATCH', { next_step: 'Anything' }),
    );

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});

describe('DELETE /projects/:id', () => {
  it('soft deletes the project and answers 204 with no body', async () => {
    const repos = fakeRepositories({ projects: [makeProject()] });
    const app = createTestApp(repos);

    const res = await app.request(`/projects/${PROJECT_ID}`, {
      method: 'DELETE',
    });

    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    expect(await repos.projects.list()).toEqual([]);
  });

  it('answers 404 when deleting twice', async () => {
    const app = createTestApp(fakeRepositories({ projects: [makeProject()] }));

    await app.request(`/projects/${PROJECT_ID}`, { method: 'DELETE' });
    const res = await app.request(`/projects/${PROJECT_ID}`, {
      method: 'DELETE',
    });

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROJECT_NOT_FOUND');
  });
});
