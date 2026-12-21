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

// In-memory repositories for tests: reads filter the given arrays, writes are not supported yet
export function fakeRepositories({
  projects = [],
  tasks = [],
  checkIns = [],
}: FakeData = {}): Repositories {
  return {
    projects: {
      listActive: async () => projects,
      findById: async (id) => projects.find((p) => p.id === id) ?? null,
      create: async () => notUsed('projects.create'),
      setStatus: async () => notUsed('projects.setStatus'),
      softDelete: async () => notUsed('projects.softDelete'),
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
