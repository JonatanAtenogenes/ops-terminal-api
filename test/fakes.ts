import { randomUUID } from 'node:crypto';
import type { Repositories } from '../src/repositories';
import type { CheckIn } from '../src/types/checkIn';
import type { Project } from '../src/types/project';
import type { Task } from '../src/types/task';

interface FakeData {
  projects?: Project[];
  tasks?: Task[];
  checkIns?: CheckIn[];
}

function notUsed(name: string): never {
  throw new Error(`${name} is not implemented in the fake repositories`);
}

// In-memory repositories for tests. They copy the given arrays, so each test starts clean
export function fakeRepositories(data: FakeData = {}): Repositories {
  const projects = [...(data.projects ?? [])];
  const tasks = [...(data.tasks ?? [])];
  const checkIns = [...(data.checkIns ?? [])];

  const activeProject = (id: string) =>
    projects.find((p) => p.id === id && p.deleted_at === null);

  return {
    projects: {
      listActive: async () => projects.filter((p) => p.deleted_at === null),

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

      async softDelete(id) {
        const project = activeProject(id);
        if (!project) return false;

        project.deleted_at = new Date().toISOString();
        return true;
      },
    },
    tasks: {
      listByProject: async (projectId) =>
        tasks.filter((t) => t.project_id === projectId),
      listByProjects: async (ids) =>
        tasks.filter((t) => ids.includes(t.project_id)),
      findById: async (id) => tasks.find((t) => t.id === id) ?? null,
      create: async () => notUsed('tasks.create'),
      complete: async () => notUsed('tasks.complete'),
      softDelete: async () => notUsed('tasks.softDelete'),
    },
    checkIns: {
      listByProject: async (projectId) =>
        checkIns.filter((c) => c.project_id === projectId),
      listByProjects: async (ids) =>
        checkIns.filter((c) => ids.includes(c.project_id)),
      upsert: async () => notUsed('checkIns.upsert'),
    },
  };
}
