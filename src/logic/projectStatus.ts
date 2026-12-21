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
  onTimePercentage: number | null;
  averageDelayDays: number | null;
  currentStreak: number;
  longestStreak: number;
}

export async function buildProjectStatus(
  repos: Repositories,
  project: Project,
  today: Date = new Date(),
): Promise<ProjectStatusData> {
  const tasks = await repos.tasks.listByProject(project.id);
  const checkIns = await repos.checkIns.listByProject(project.id);

  const { completed, pending, percentage } = calculateProgress(tasks);
  const { onTimePercentage, averageDelayDays } = calculateTrend(tasks);
  const { current, longest } = calculateStreaks(
    checkIns.map((c) => c.date),
    today,
  );

  return {
    project,
    completed,
    pending,
    percentage,
    onTimePercentage,
    averageDelayDays,
    currentStreak: current,
    longestStreak: longest,
  };
}
