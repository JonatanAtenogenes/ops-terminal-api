import { describe, it, expect } from 'vitest';
import { buildSituationReport } from '../src/logic/situationReport';
import type { CheckIn } from '../src/types/checkIn';
import type { Project } from '../src/types/project';
import type { Task } from '../src/types/task';
import { fakeRepositories } from './fakes';

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'project-1',
    name: 'Ops Terminal',
    description: null,
    status: 'active',
    start_date: '2026-07-01',
    due_date: null,
    deleted_at: null,
    created_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    project_id: 'project-1',
    title: 'Sample task',
    status: 'todo',
    priority: 'medium',
    due_date: null,
    completed_at: null,
    deleted_at: null,
    created_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeCheckIn(overrides: Partial<CheckIn> = {}): CheckIn {
  return {
    id: 'check-in-1',
    project_id: 'project-1',
    date: '2026-07-18',
    note: null,
    created_at: '',
    ...overrides,
  };
}

describe('buildSituationReport', () => {
  it('returns empty summaries when there are no active projects', async () => {
    const result = await buildSituationReport(fakeRepositories());

    expect(result.project_summaries).toEqual([]);
    expect(result.tasks_today).toEqual([]);
    expect(result.tasks_overdue).toEqual([]);
  });

  it('calculates progress percentage and current streak per project', async () => {
    const repos = fakeRepositories({
      projects: [makeProject()],
      tasks: [
        makeTask({ id: 't1', status: 'done' }),
        makeTask({ id: 't2', status: 'todo' }),
      ],
      checkIns: [
        makeCheckIn({ id: 'c1', date: '2026-07-17' }),
        makeCheckIn({ id: 'c2', date: '2026-07-18' }),
      ],
    });

    const result = await buildSituationReport(repos, new Date('2026-07-18'));

    expect(result.project_summaries).toHaveLength(1);
    expect(result.project_summaries[0].percentage).toBe(50);
    expect(result.project_summaries[0].current_streak).toBe(2);
  });

  it('classifies a task due today separately from overdue tasks', async () => {
    const repos = fakeRepositories({
      projects: [makeProject()],
      tasks: [
        makeTask({
          id: 't1',
          title: 'Due today',
          due_date: '2026-07-18',
          status: 'todo',
        }),
        makeTask({
          id: 't2',
          title: 'Overdue task',
          due_date: '2026-07-15',
          status: 'in_progress',
        }),
      ],
    });

    const result = await buildSituationReport(repos, new Date('2026-07-18'));

    expect(result.tasks_today).toHaveLength(1);
    expect(result.tasks_today[0].task_title).toBe('Due today');

    expect(result.tasks_overdue).toHaveLength(1);
    expect(result.tasks_overdue[0].task_title).toBe('Overdue task');
    expect(result.tasks_overdue[0].days_late).toBe(3);
  });

  it('excludes done tasks and tasks without a due_date from today/overdue lists', async () => {
    const repos = fakeRepositories({
      projects: [makeProject()],
      tasks: [
        makeTask({
          id: 't1',
          title: 'Done but overdue date',
          due_date: '2026-07-10',
          status: 'done',
        }),
        makeTask({
          id: 't2',
          title: 'No due date',
          due_date: null,
          status: 'todo',
        }),
      ],
    });

    const result = await buildSituationReport(repos, new Date('2026-07-18'));

    expect(result.tasks_today).toEqual([]);
    expect(result.tasks_overdue).toEqual([]);
  });

  it('aggregates data across multiple active projects independently', async () => {
    const repos = fakeRepositories({
      projects: [
        makeProject({ id: 'a', name: 'Project A' }),
        makeProject({ id: 'b', name: 'Project B' }),
      ],
      tasks: [
        makeTask({ id: 'ta', project_id: 'a', status: 'done' }),
        makeTask({
          id: 'tb',
          project_id: 'b',
          due_date: '2026-07-16',
          status: 'todo',
        }),
      ],
    });

    const result = await buildSituationReport(repos, new Date('2026-07-18'));

    expect(result.project_summaries).toHaveLength(2);
    expect(
      result.project_summaries.find((s) => s.project.name === 'Project A')
        ?.percentage,
    ).toBe(100);
    expect(result.tasks_overdue).toHaveLength(1);
    expect(result.tasks_overdue[0].project_name).toBe('Project B');
  });
});
