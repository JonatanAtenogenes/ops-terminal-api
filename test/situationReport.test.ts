import { describe, it, expect, vi } from 'vitest';
import { makeProject, makeTask, makeCheckIn } from './builders';
import { buildSituationReport } from '../src/logic/situationReport';
import { fakeRepositories } from './fakes';

describe('buildSituationReport', () => {
  it('returns empty summaries when there are no active projects', async () => {
    const result = await buildSituationReport(fakeRepositories(), '2026-07-18');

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

    const result = await buildSituationReport(repos, '2026-07-18');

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

    const result = await buildSituationReport(repos, '2026-07-18');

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

    const result = await buildSituationReport(repos, '2026-07-18');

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

    const result = await buildSituationReport(repos, '2026-07-18');

    expect(result.project_summaries).toHaveLength(2);
    expect(
      result.project_summaries.find((s) => s.project.name === 'Project A')
        ?.percentage,
    ).toBe(100);
    expect(result.tasks_overdue).toHaveLength(1);
    expect(result.tasks_overdue[0].project_name).toBe('Project B');
  });

  it('reads tasks and check-ins in one query each, whatever the number of projects', async () => {
    const repos = fakeRepositories({
      projects: [
        makeProject({ id: 'a', name: 'Project A' }),
        makeProject({ id: 'b', name: 'Project B' }),
        makeProject({ id: 'c', name: 'Project C' }),
      ],
    });
    const perProjectTasks = vi.spyOn(repos.tasks, 'listByProject');
    const perProjectCheckIns = vi.spyOn(repos.checkIns, 'listByProject');
    const batchTasks = vi.spyOn(repos.tasks, 'listByProjects');
    const batchCheckIns = vi.spyOn(repos.checkIns, 'listByProjects');

    await buildSituationReport(repos, '2026-07-18');

    expect(batchTasks).toHaveBeenCalledTimes(1);
    expect(batchCheckIns).toHaveBeenCalledTimes(1);
    expect(perProjectTasks).not.toHaveBeenCalled();
    expect(perProjectCheckIns).not.toHaveBeenCalled();
  });
});
