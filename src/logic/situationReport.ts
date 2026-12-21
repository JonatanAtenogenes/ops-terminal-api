import { calculateStreaks } from './streaks';
import { calculateProgress } from './progress';
import type { Repositories } from '../repositories';
import type { Project } from '../types/project';
import type { Task } from '../types/task';

export interface ProjectSummary {
  project: Project;
  percentage: number;
  currentStreak: number;
}

export interface DueTaskSummary {
  projectName: string;
  taskTitle: string;
  priority: Task['priority'];
  daysLate?: number; // present only for overdue tasks
}

export interface SituationReportData {
  projectSummaries: ProjectSummary[];
  tasksToday: DueTaskSummary[];
  tasksOverdue: DueTaskSummary[];
}

export async function buildSituationReport(
  repos: Repositories,
  today: Date = new Date(),
): Promise<SituationReportData> {
  const projects = await repos.projects.listActive();
  const todayStr = today.toISOString().split('T')[0];

  const projectSummaries: ProjectSummary[] = [];
  const tasksToday: DueTaskSummary[] = [];
  const tasksOverdue: DueTaskSummary[] = [];

  for (const project of projects) {
    const tasks = await repos.tasks.listByProject(project.id);
    const checkIns = await repos.checkIns.listByProject(project.id);

    const { percentage } = calculateProgress(tasks);
    const { current } = calculateStreaks(
      checkIns.map((c) => c.date),
      today,
    );

    projectSummaries.push({ project, percentage, currentStreak: current });

    for (const task of tasks) {
      if (task.status === 'done' || !task.due_date) continue;

      if (task.due_date === todayStr) {
        tasksToday.push({
          projectName: project.name,
          taskTitle: task.title,
          priority: task.priority,
        });
      } else if (task.due_date < todayStr) {
        const daysLate = Math.round(
          (new Date(todayStr).getTime() - new Date(task.due_date).getTime()) /
            (1000 * 60 * 60 * 24),
        );
        tasksOverdue.push({
          projectName: project.name,
          taskTitle: task.title,
          priority: task.priority,
          daysLate,
        });
      }
    }
  }
  return { projectSummaries, tasksToday, tasksOverdue };
}
