import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { Repositories } from '../repositories';
import { PROJECT_STATUSES } from '../types/app-database';
import { ApiError } from '../lib/errors';
import { isUniqueViolation } from '../lib/postgres';
import { idParam, onInvalid } from '../lib/validation';

const createProjectBody = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1).optional(),
  due_date: z.iso.date().optional(),
});

const listProjectsQuery = z.object({
  status: z.enum(PROJECT_STATUSES).optional(),
});

const setNextStepBody = z.object({
  // null clears the note
  next_step: z.string().trim().min(1).max(500).nullable(),
});

const setStatusBody = z.object({
  status: z.enum(PROJECT_STATUSES),
});

function projectNotFound(): ApiError {
  return new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
}

export function projectRoutes(repos: Repositories) {
  const routes = new Hono();

  routes.get(
    '/',
    zValidator('query', listProjectsQuery, onInvalid),
    async (c) => {
      const { status } = c.req.valid('query');

      const projects = await repos.projects.list(status);
      return c.json(projects);
    },
  );

  routes.post(
    '/',
    zValidator('json', createProjectBody, onInvalid),
    async (c) => {
      const body = c.req.valid('json');

      try {
        const project = await repos.projects.create(body);
        return c.json(project, 201);
      } catch (error) {
        // projects_name_active_unique: only one active project per name
        if (isUniqueViolation(error)) {
          throw new ApiError(
            409,
            'PROJECT_NAME_TAKEN',
            `A project named "${body.name}" already exists.`,
          );
        }
        throw error;
      }
    },
  );

  routes.patch(
    '/:id/status',
    zValidator('param', idParam, onInvalid),
    zValidator('json', setStatusBody, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');
      const { status } = c.req.valid('json');

      const project = await repos.projects.setStatus(id, status);
      if (!project) throw projectNotFound();

      return c.json(project);
    },
  );

  routes.patch(
    '/:id/next-step',
    zValidator('param', idParam, onInvalid),
    zValidator('json', setNextStepBody, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');
      const { next_step } = c.req.valid('json');

      const project = await repos.projects.setNextStep(id, next_step);
      if (!project) throw projectNotFound();

      return c.json(project);
    },
  );

  routes.delete('/:id', zValidator('param', idParam, onInvalid), async (c) => {
    const { id } = c.req.valid('param');

    const deleted = await repos.projects.softDelete(id);
    if (!deleted) throw projectNotFound();

    return c.body(null, 204);
  });

  return routes;
}
