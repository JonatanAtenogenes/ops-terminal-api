import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../src/types/app-database';

const schema = readFileSync(
  new URL('../supabase/schema.sql', import.meta.url),
  'utf8',
);

// Reads the allowed values of a CHECK constraint from the dumped schema
function checkValues(constraintName: string): string[] {
  const line = schema
    .split('\n')
    .find((l) => l.includes(`"${constraintName}"`));
  if (!line)
    throw new Error(`Constraint ${constraintName} not found in schema.sql`);

  return [...line.matchAll(/'([a-z_]+)'::"text"/g)].map((m) => m[1]);
}

describe('type unions match the CHECK constraints in schema.sql', () => {
  it('project statuses', () => {
    expect([...PROJECT_STATUSES].sort()).toEqual(
      checkValues('projects_status_check').sort(),
    );
  });

  it('task statuses', () => {
    expect([...TASK_STATUSES].sort()).toEqual(
      checkValues('tasks_status_check').sort(),
    );
  });

  it('task priorities', () => {
    expect([...TASK_PRIORITIES].sort()).toEqual(
      checkValues('tasks_priority_check').sort(),
    );
  });
});
