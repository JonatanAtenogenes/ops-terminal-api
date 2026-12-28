import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Repositories } from '../repositories';
import { TASK_PRIORITIES } from '../types/app-database';
import { ApiError } from '../lib/errors';
import { idParam, onInvalid } from '../lib/validation';
import { completeTask } from '../services/completeTask';
import { todayIn } from '../lib/dates';
import { requireTimeZone, type TimeZoneEnv } from '../lib/timezone';
import { compareTasks } from '../logic/taskOrder';

const createTaskBody = z.object({
  title: z.string().trim().min(1),
  priority: z.enum(TASK_PRIORITIES).optional(),
  due_date: z.iso.date().optional(),
});

const createCheckInBody = z.object({
  note: z.string().trim().min(1).optional(),
});

export function taskRoutes(repos: Repositories) {
  const routes = new Hono();

  async function requireProject(id: string) {
    const project = await repos.projects.findById(id);
    if (!project)
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    return project;
  }

  routes.get(
    '/projects/:id/tasks',
    zValidator('param', idParam, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');
      await requireProject(id);

      // Work order: closest due date, then priority; done tasks last
      const tasks = await repos.tasks.listByProject(id);
      return c.json(tasks.sort(compareTasks));
    },
  );

  routes.post(
    '/projects/:id/tasks',
    zValidator('param', idParam, onInvalid),
    zValidator('json', createTaskBody, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');
      const body = c.req.valid('json');
      await requireProject(id);

      const task = await repos.tasks.create({ project_id: id, ...body });
      return c.json(task, 201);
    },
  );

  routes.post(
    '/projects/:id/check-ins',
    requireTimeZone,
    zValidator('param', idParam, onInvalid),
    zValidator('json', createCheckInBody, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');
      const { note } = c.req.valid('json');
      await requireProject(id);

      const checkIn = await repos.checkIns.upsert({
        project_id: id,
        date: todayIn(c.get('timeZone')),
        note,
      });
      return c.json(checkIn, 201);
    },
  );

  routes.post(
    '/tasks/:id/complete',
    requireTimeZone,
    zValidator('param', idParam, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');

      const result = await completeTask(repos, id, todayIn(c.get('timeZone')));
      return c.json(result);
    },
  );

  routes.delete(
    '/tasks/:id',
    zValidator('param', idParam, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');

      const deleted = await repos.tasks.softDelete(id);
      if (!deleted)
        throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found.');

      return c.body(null, 204);
    },
  );

  return routes;
}
