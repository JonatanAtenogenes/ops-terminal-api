import { describe, it, expect } from 'vitest';
import { PROJECT_ID, makeProject, makeTask } from './builders';
import { createTestApp, fakeRepositories } from './fakes';
import { buildSituationReport } from '../src/logic/situationReport';
import { compareTasks } from '../src/logic/taskOrder';
import type { Task } from '../src/types/task';

function sortedTitles(tasks: Task[]): string[] {
  return [...tasks].sort(compareTasks).map((t) => t.title);
}

describe('compareTasks', () => {
  it('puts the closest due date first, whatever the priority', () => {
    const titles = sortedTitles([
      makeTask({ title: 'later', due_date: '2027-01-19', priority: 'high' }),
      makeTask({ title: 'sooner', due_date: '2027-01-02', priority: 'low' }),
    ]);

    expect(titles).toEqual(['sooner', 'later']);
  });

  it('sorts tasks due the same day by priority', () => {
    const due_date = '2027-01-04';
    const titles = sortedTitles([
      makeTask({ title: 'low', due_date, priority: 'low' }),
      makeTask({ title: 'medium', due_date, priority: 'medium' }),
      makeTask({ title: 'high', due_date, priority: 'high' }),
    ]);

    expect(titles).toEqual(['high', 'medium', 'low']);
  });

  it('puts tasks without a date after the dated ones, by priority', () => {
    const titles = sortedTitles([
      makeTask({ title: 'no date, low', priority: 'low' }),
      makeTask({ title: 'no date, high', priority: 'high' }),
      makeTask({ title: 'dated', due_date: '2027-01-19', priority: 'low' }),
    ]);

    expect(titles).toEqual(['dated', 'no date, high', 'no date, low']);
  });

  it('keeps the incoming order when date and priority tie', () => {
    const titles = sortedTitles([
      makeTask({ title: 'created first', due_date: '2027-01-04' }),
      makeTask({ title: 'created second', due_date: '2027-01-04' }),
    ]);

    expect(titles).toEqual(['created first', 'created second']);
  });

  it('puts done tasks last, the most recently finished first', () => {
    const titles = sortedTitles([
      makeTask({
        title: 'done earlier',
        status: 'done',
        completed_at: '2026-12-20T18:00:00+00:00',
      }),
      makeTask({
        title: 'done later',
        status: 'done',
        completed_at: '2026-12-27T18:00:00Z',
      }),
      makeTask({ title: 'pending' }),
    ]);

    expect(titles).toEqual(['pending', 'done later', 'done earlier']);
  });
});

describe('endpoints that list tasks', () => {
  it('GET /projects/:id/tasks answers in work order', async () => {
    const app = createTestApp(
      fakeRepositories({
        projects: [makeProject()],
        tasks: [
          makeTask({ id: 't1', title: 'second', due_date: '2027-01-19' }),
          makeTask({ id: 't2', title: 'first', due_date: '2027-01-02' }),
        ],
      }),
    );

    const res = await app.request(`/projects/${PROJECT_ID}/tasks`);
    const body = (await res.json()) as Task[];

    expect(body.map((t) => t.title)).toEqual(['first', 'second']);
  });

  it('the report sorts tasks across projects, not project by project', async () => {
    const repos = fakeRepositories({
      projects: [
        makeProject({ id: 'a', name: 'Project A' }),
        makeProject({ id: 'b', name: 'Project B' }),
      ],
      tasks: [
        makeTask({
          id: 't1',
          project_id: 'a',
          title: '1 day late',
          due_date: '2026-07-17',
        }),
        makeTask({
          id: 't2',
          project_id: 'b',
          title: '5 days late',
          due_date: '2026-07-13',
        }),
      ],
    });

    const result = await buildSituationReport(repos, '2026-07-18');

    expect(result.tasks_overdue.map((t) => t.task_title)).toEqual([
      '5 days late',
      '1 day late',
    ]);
    expect(result.tasks_overdue.map((t) => t.days_late)).toEqual([5, 1]);
  });
});
