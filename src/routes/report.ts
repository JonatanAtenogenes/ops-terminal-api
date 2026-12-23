import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { Repositories } from '../repositories';
import { ApiError } from '../lib/errors';
import { todayIn } from '../lib/dates';
import { requireTimeZone, type TimeZoneEnv } from '../lib/timezone';
import { idParam, onInvalid } from '../lib/validation';
import { buildOverview } from '../logic/overview';
import { buildProjectStatus } from '../logic/projectStatus';
import { buildSituationReport } from '../logic/situationReport';

export function reportRoutes(repos: Repositories) {
  const routes = new Hono<TimeZoneEnv>();

  // Home screen data for the Android app, calculated in the client's time zone
  routes.get('/projects/overview', requireTimeZone, async (c) => {
    const overview = await buildOverview(repos, todayIn(c.get('timeZone')));
    return c.json(overview);
  });

  routes.get(
    '/projects/:id/status',
    requireTimeZone,
    zValidator('param', idParam, onInvalid),
    async (c) => {
      const { id } = c.req.valid('param');
      const timeZone = c.get('timeZone');

      const project = await repos.projects.findById(id);
      if (!project)
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');

      const status = await buildProjectStatus(
        repos,
        project,
        todayIn(timeZone),
        timeZone,
      );
      return c.json(status);
    },
  );

  routes.get('/report', requireTimeZone, async (c) => {
    const report = await buildSituationReport(
      repos,
      todayIn(c.get('timeZone')),
    );
    return c.json(report);
  });

  return routes;
}
