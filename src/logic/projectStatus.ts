import { calculateProgress } from './progress';
import { calculateTrend } from './trend';
import { calculateStreaks } from './streaks';
import type { Repositories } from '../repositories';
import type { Project } from '../types/project';

export interface ProjectStatusData {
  project: Project;
  completed: number;
  pending: number;
  percentage: number;
  on_time_percentage: number | null;
  average_delay_days: number | null;
  current_streak: number;
  longest_streak: number;
}

export async function buildProjectStatus(
  repos: Repositories,
  project: Project,
  today: string,
  timeZone: string,
): Promise<ProjectStatusData> {
  const tasks = await repos.tasks.listByProject(project.id);
  const checkIns = await repos.checkIns.listByProject(project.id);

  const { completed, pending, percentage } = calculateProgress(tasks);
  const { on_time_percentage, average_delay_days } = calculateTrend(
    tasks,
    timeZone,
  );
  const { current, longest } = calculateStreaks(
    checkIns.map((c) => c.date),
    today,
  );

  return {
    project,
    completed,
    pending,
    percentage,
    on_time_percentage,
    average_delay_days,
    current_streak: current,
    longest_streak: longest,
  };
}
