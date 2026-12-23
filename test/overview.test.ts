import { describe, it, expect } from 'vitest';
import { buildOverview } from '../src/logic/overview';
import { makeCheckIn, makeProject, makeTask } from './builders';
import { fakeRepositories } from './fakes';

const TODAY = '2026-12-23';

describe('buildOverview', () => {
  it('puts never-worked projects first, then the oldest last check-in', async () => {
    const repos = fakeRepositories({
      projects: [
        makeProject({ id: 'recent', name: 'Recent' }),
        makeProject({ id: 'never', name: 'Never' }),
        makeProject({ id: 'old', name: 'Old' }),
      ],
      checkIns: [
        makeCheckIn({ id: 'c1', project_id: 'recent', date: '2026-12-22' }),
        makeCheckIn({ id: 'c2', project_id: 'old', date: '2026-11-01' }),
      ],
    });

    const result = await buildOverview(repos, TODAY);

    expect(result.map((o) => o.project.name)).toEqual(['Never', 'Old', 'Recent']);
    expect(result[0].last_check_in).toBeNull();
    expect(result[1].last_check_in).toBe('2026-11-01');
  });

  it('marks the last 7 days from oldest to newest, ending today', async () => {
    const repos = fakeRepositories({
      projects: [makeProject()],
      checkIns: [
        makeCheckIn({ id: 'c1', date: '2026-12-17' }), // 6 days ago: first slot
        makeCheckIn({ id: 'c2', date: '2026-12-22' }), // yesterday
        makeCheckIn({ id: 'c3', date: '2026-12-23' }), // today: last slot
        makeCheckIn({ id: 'c4', date: '2026-12-10' }), // outside the week
      ],
    });

    const [overview] = await buildOverview(repos, TODAY);

    expect(overview.last_7_days).toEqual([true, false, false, false, false, true, true]);
    expect(overview.current_streak).toBe(2);
  });

  it('calculates progress and leaves paused projects out', async () => {
    const repos = fakeRepositories({
      projects: [makeProject(), makeProject({ id: 'paused', name: 'Paused', status: 'paused' })],
      tasks: [
        makeTask({ id: 't1', status: 'done' }),
        makeTask({ id: 't2', status: 'todo' }),
        makeTask({ id: 't3', project_id: 'paused', status: 'done' }),
      ],
    });

    const result = await buildOverview(repos, TODAY);

    expect(result).toHaveLength(1);
    expect(result[0].percentage).toBe(50);
  });

  it('includes the project next step', async () => {
    const repos = fakeRepositories({
      projects: [
        makeProject({ next_step: 'Wire the overview screen', next_step_at: '2026-12-20T03:00:00.000Z' }),
      ],
    });

    const [overview] = await buildOverview(repos, TODAY);

    expect(overview.project.next_step).toBe('Wire the overview screen');
  });
});
