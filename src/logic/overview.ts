import { addDays } from '../lib/dates';
import type { Repositories } from '../repositories';
import type { Project } from '../types/project';
import { calculateProgress } from './progress';
import { calculateStreaks } from './streaks';

export interface ProjectOverview {
  project: Project;
  percentage: number;
  current_streak: number;
  last_check_in: string | null; // calendar day; null means never worked on
  last_7_days: boolean[]; // oldest to newest, ending today
}

// The home screen of the Android app: active projects, the most forgotten first
export async function buildOverview(
  repos: Repositories,
  today: string,
): Promise<ProjectOverview[]> {
  const projects = await repos.projects.listActive();
  const ids = projects.map((p) => p.id);

  // Two queries for every project at once, instead of two per project
  const [tasks, checkIns] = await Promise.all([
    repos.tasks.listByProjects(ids),
    repos.checkIns.listByProjects(ids),
  ]);

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  const overview = projects.map((project) => {
    const projectTasks = tasks.filter((t) => t.project_id === project.id);
    const days = checkIns.filter((c) => c.project_id === project.id).map((c) => c.date);
    const worked = new Set(days);

    // ISO dates sort as strings, so the max is the most recent day
    const lastCheckIn = days.length === 0 ? null : days.reduce((a, b) => (a > b ? a : b));

    return {
      project,
      percentage: calculateProgress(projectTasks).percentage,
      current_streak: calculateStreaks(days, today).current,
      last_check_in: lastCheckIn,
      last_7_days: week.map((day) => worked.has(day)),
    };
  });

  // Never worked on first, then the oldest last check-in
  return overview.sort((a, b) => {
    if (a.last_check_in === b.last_check_in) return 0;
    if (a.last_check_in === null) return -1;
    if (b.last_check_in === null) return 1;
    return a.last_check_in < b.last_check_in ? -1 : 1;
  });
}
