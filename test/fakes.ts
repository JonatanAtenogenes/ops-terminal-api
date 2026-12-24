import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app';
import type { Repositories } from '../src/repositories';
import type { CheckIn } from '../src/types/checkIn';
import type { Project } from '../src/types/project';
import type { Task } from '../src/types/task';

interface FakeData {
  projects?: Project[];
  tasks?: Task[];
  checkIns?: CheckIn[];
}

// In-memory repositories for tests. They copy the given arrays, so each test starts clean
export function fakeRepositories(data: FakeData = {}): Repositories {
  const projects = [...(data.projects ?? [])];
  const tasks = [...(data.tasks ?? [])];
  const checkIns = [...(data.checkIns ?? [])];

  const activeProject = (id: string) =>
    projects.find((p) => p.id === id && p.deleted_at === null);
  const activeTask = (id: string) =>
    tasks.find((t) => t.id === id && t.deleted_at === null);

  return {
    projects: {
      list: async (status) =>
        projects.filter(
          (p) =>
            p.deleted_at === null &&
            (status === undefined || p.status === status),
        ),

      listActive: async () =>
        projects.filter((p) => p.deleted_at === null && p.status === 'active'),

      findById: async (id) => activeProject(id) ?? null,

      async create(input) {
        // Same rule as the projects_name_active_unique index
        if (
          projects.some((p) => p.name === input.name && p.deleted_at === null)
        ) {
          throw {
            code: '23505',
            message: 'duplicate key value violates unique constraint',
          };
        }

        const project: Project = {
          id: randomUUID(),
          name: input.name,
          description: input.description ?? null,
          status: 'active',
          start_date: new Date().toISOString().slice(0, 10),
          due_date: input.due_date ?? null,
          next_step: null,
          next_step_at: null,
          deleted_at: null,
          created_at: new Date().toISOString(),
        };
        projects.push(project);
        return project;
      },

      async setStatus(id, status) {
        const project = activeProject(id);
        if (!project) return null;

        project.status = status;
        return project;
      },

      async setNextStep(id, nextStep) {
        const project = activeProject(id);
        if (!project) return null;

        project.next_step = nextStep;
        project.next_step_at = nextStep === null ? null : new Date().toISOString();
        return project;
      },

      async softDelete(id) {
        const project = activeProject(id);
        if (!project) return false;

        project.deleted_at = new Date().toISOString();
        return true;
      },
    },
    tasks: {
      listByProject: async (projectId) =>
        tasks.filter(
          (t) => t.project_id === projectId && t.deleted_at === null,
        ),

      listByProjects: async (ids) =>
        tasks.filter(
          (t) => ids.includes(t.project_id) && t.deleted_at === null,
        ),

      findById: async (id) => activeTask(id) ?? null,

      async create(input) {
        const task: Task = {
          id: randomUUID(),
          project_id: input.project_id,
          title: input.title,
          status: 'todo',
          priority: input.priority ?? 'medium',
          due_date: input.due_date ?? null,
          completed_at: null,
          deleted_at: null,
          created_at: new Date().toISOString(),
        };
        tasks.push(task);
        return task;
      },

      async complete(id) {
        const task = activeTask(id);
        if (!task || task.status === 'done') return null;

        task.status = 'done';
        task.completed_at = new Date().toISOString();
        return task;
      },

      async softDelete(id) {
        const task = activeTask(id);
        if (!task) return false;

        task.deleted_at = new Date().toISOString();
        return true;
      },
    },
    checkIns: {
      listByProject: async (projectId) =>
        checkIns.filter((c) => c.project_id === projectId),

      listByProjects: async (ids) =>
        checkIns.filter((c) => ids.includes(c.project_id)),

      // Same rule as the (project_id, date) unique constraint: a second check-in that day updates the first
      async upsert(input) {
        const existing = checkIns.find(
          (c) => c.project_id === input.project_id && c.date === input.date,
        );
        if (existing) {
          if (input.note !== undefined) existing.note = input.note;
          return existing;
        }

        const checkIn: CheckIn = {
          id: randomUUID(),
          project_id: input.project_id,
          date: input.date,
          note: input.note ?? null,
          created_at: new Date().toISOString(),
        };
        checkIns.push(checkIn);
        return checkIn;
      },
    },
  };
}

export const TEST_API_KEY = 'test-api-key-0123456789abcdefghijklmnop';

// App wired with fake repositories whose requests carry the API key, so route tests focus on the route
export function createTestApp(repos: Repositories) {
  const app = createApp(repos, TEST_API_KEY);

  return {
    request(path: string, init: RequestInit = {}) {
      const headers = new Headers(init.headers);
      headers.set('X-API-Key', TEST_API_KEY);
      return app.request(path, { ...init, headers });
    },
  };
}
