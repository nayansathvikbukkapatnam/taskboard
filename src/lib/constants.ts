export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;
export const STATUSES = ["To Do", "In Progress", "In Review", "Blocked", "Done"] as const;

/** Seeded into the categories collection the first time it is read while empty. */
export const DEFAULT_CATEGORIES = ["Bug", "Feature", "Tech Debt", "Chore", "Research"];

export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

export interface Category {
  _id: string;
  name: string;
}

export interface Task {
  _id: string;
  jiraKey: string;
  details: string;
  priority: Priority;
  category: string;
  prNumber: string;
  status: Status;
  mergedToMaster: boolean;
  comments: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskInput = Omit<Task, "_id" | "createdAt" | "updatedAt">;
