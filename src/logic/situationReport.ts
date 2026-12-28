import { calculateStreaks } from './streaks';
import { calculateProgress } from './progress';
import type { Repositories } from '../repositories';
import type { Project } from '../types/project';
import type { Task } from '../types/task';
import { daysBetween } from '../lib/dates';
import { compareTasks } from './taskOrder';

export interface ProjectSummary {
  project: Project;
  percentage: number;
  current_streak: number;
}

export interface DueTaskSummary {
  project_id: string; // to open the project from the report
  project_name: string;
  task_id: string; // to complete the task from the report
  task_title: string;
  priority: Task['priority'];
  days_late?: number; // present only for overdue tasks
}

export interface SituationReportData {
  project_summaries: ProjectSummary[];
  tasks_today: DueTaskSummary[];
  tasks_overdue: DueTaskSummary[];
}

export async function buildSituationReport(
  repos: Repositories,
  today: string,
): Promise<SituationReportData> {
  const projects = await repos.projects.listActive();
  const ids = projects.map((p) => p.id);

  // Two queries for every project at once, instead of two per project
  const [tasks, checkIns] = await Promise.all([
    repos.tasks.listByProjects(ids),
    repos.checkIns.listByProjects(ids),
  ]);

  const projectSummaries: ProjectSummary[] = [];
  const dueTasks: { project: Project; task: Task; daysLate: number }[] = [];

  for (const project of projects) {
    const projectTasks = tasks.filter((t) => t.project_id === project.id);
    const days = checkIns
      .filter((c) => c.project_id === project.id)
      .map((c) => c.date);

    const { percentage } = calculateProgress(projectTasks);
    const { current } = calculateStreaks(days, today);

    projectSummaries.push({ project, percentage, current_streak: current });

    // Pending tasks due today or earlier; later ones are not in the report
    for (const task of projectTasks) {
      if (task.status === 'done' || !task.due_date || task.due_date > today) {
        continue;
      }
      dueTasks.push({
        project,
        task,
        daysLate: daysBetween(task.due_date, today),
      });
    }
  }

  // Sorted together, so the order does not depend on the project
  dueTasks.sort((a, b) => compareTasks(a.task, b.task));

  const tasksToday: DueTaskSummary[] = [];
  const tasksOverdue: DueTaskSummary[] = [];

  for (const { project, task, daysLate } of dueTasks) {
    const summary = {
      project_id: project.id,
      project_name: project.name,
      task_id: task.id,
      task_title: task.title,
      priority: task.priority,
    };

    if (daysLate === 0) tasksToday.push(summary);
    else tasksOverdue.push({ ...summary, days_late: daysLate });
  }

  return {
    project_summaries: projectSummaries,
    tasks_today: tasksToday,
    tasks_overdue: tasksOverdue,
  };
}
