import { describe, it, expect } from 'vitest';
import { calculateTrend } from '../src/logic/trend';
import type { Task } from '../src/types/task';

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: 'test-id',
    project_id: 'project-id',
    title: 'Test task',
    status: 'done',
    priority: 'medium',
    due_date: null,
    completed_at: null,
    deleted_at: null,
    created_at: '2026-07-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('calculateTrend', () => {
  it('returns null across the board when there are no evaluable tasks', () => {
    const result = calculateTrend([], 'UTC');
    expect(result).toEqual({
      on_time_percentage: null,
      average_delay_days: null,
      evaluated_count: 0,
    });
  });

  it('excludes tasks without a due_date', () => {
    const tasks = [
      makeTask({ due_date: null, completed_at: '2026-07-10T00:00:00.000Z' }),
    ];
    const result = calculateTrend(tasks, 'UTC');
    expect(result.evaluated_count).toBe(0);
    expect(result.on_time_percentage).toBeNull();
  });

  it('excludes tasks that are not completed even if they have a due_date', () => {
    const tasks = [
      makeTask({ status: 'todo', due_date: '2026-07-10', completed_at: null }),
    ];
    const result = calculateTrend(tasks, 'UTC');
    expect(result.evaluated_count).toBe(0);
  });

  it('is 100% on time when every task is completed on or before the due date', () => {
    const tasks = [
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-09T00:00:00.000Z',
      }),
      makeTask({
        due_date: '2026-07-12',
        completed_at: '2026-07-12T00:00:00.000Z',
      }),
    ];
    const result = calculateTrend(tasks, 'UTC');
    expect(result.on_time_percentage).toBe(100);
    expect(result.average_delay_days).toBeNull();
  });

  it('calculates on-time percentage and average delay with a mixed set', () => {
    const tasks = [
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-10T00:00:00.000Z',
      }), // on time
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-12T00:00:00.000Z',
      }), // 2 days late
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-14T00:00:00.000Z',
      }), // 4 days late
    ];
    const result = calculateTrend(tasks, 'UTC');
    expect(result.evaluated_count).toBe(3);
    expect(result.on_time_percentage).toBe(33); // 1 out of 3
    expect(result.average_delay_days).toBe(3); // average of 2 and 4
  });

  it('is 0% on time when every task arrives late', () => {
    const tasks = [
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-11T00:00:00.000Z',
      }),
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-13T00:00:00.000Z',
      }),
    ];
    const result = calculateTrend(tasks, 'UTC');
    expect(result.on_time_percentage).toBe(0);
    expect(result.average_delay_days).toBe(2); // (1+3)/2
  });

  it('counts a task finished later on its due date as on time', () => {
    // 17:00 in Mexico City on the due date
    const tasks = [
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-10T23:00:00.000Z',
      }),
    ];
    expect(
      calculateTrend(tasks, 'America/Mexico_City').on_time_percentage,
    ).toBe(100);
  });

  it('uses the local day even when the UTC day has already changed', () => {
    // 21:00 on Jul 10 in Mexico City is already Jul 11 in UTC
    const tasks = [
      makeTask({
        due_date: '2026-07-10',
        completed_at: '2026-07-11T03:00:00.000Z',
      }),
    ];
    expect(
      calculateTrend(tasks, 'America/Mexico_City').on_time_percentage,
    ).toBe(100);
    expect(calculateTrend(tasks, 'UTC').on_time_percentage).toBe(0);
  });
});
