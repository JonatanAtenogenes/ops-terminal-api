import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { Repositories } from '../repositories';
import { ApiError } from '../lib/errors';
import { idParam, onInvalid } from '../lib/validation';
import { buildProjectStatus } from '../logic/projectStatus';
import { buildSituationReport } from '../logic/situationReport';

export function reportRoutes(repos: Repositories) {
  const routes = new Hono();

  routes.get(
    '/projects/:id/status',
    zValidator('param', idParam, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');

      const project = await repos.projects.findById(id);
      if (!project)
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');

      const status = await buildProjectStatus(repos, project);
      return c.json(status);
    },
  );

  routes.get('/report', async (c) => {
    const report = await buildSituationReport(repos);
    return c.json(report);
  });

  return routes;
}
