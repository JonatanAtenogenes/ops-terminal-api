import type { MergeDeep } from 'type-fest';
import type { Database as GeneratedDatabase } from './database';

// Mirror the CHECK constraints in supabase/schema.sql
export const PROJECT_STATUSES = ['active', 'paused', 'archived'] as const;
export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

// The generator types CHECK columns as plain string; narrow them once, here
export type Database = MergeDeep<
  GeneratedDatabase,
  {
    public: {
      Tables: {
        projects: {
          Row: { status: ProjectStatus };
          Insert: { status?: ProjectStatus };
          Update: { status?: ProjectStatus };
        };
        tasks: {
          Row: { status: TaskStatus; priority: TaskPriority };
          Insert: { status?: TaskStatus; priority?: TaskPriority };
          Update: { status?: TaskStatus; priority?: TaskPriority };
        };
      };
    };
  }
>;

type Tables = Database['public']['Tables'];
export type Row<T extends keyof Tables> = Tables[T]['Row'];
export type Insert<T extends keyof Tables> = Tables[T]['Insert'];
