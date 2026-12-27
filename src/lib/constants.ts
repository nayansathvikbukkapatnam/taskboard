export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;
export const CATEGORIES = ["Bug", "Feature", "Tech Debt", "Chore", "Research"] as const;
export const STATUSES = ["To Do", "In Progress", "In Review", "Blocked", "Done"] as const;

export type Priority = (typeof PRIORITIES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];

export interface Task {
  _id: string;
  jiraKey: string;
  details: string;
  priority: Priority;
  category: Category;
  prNumber: string;
  status: Status;
  mergedToMaster: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TaskInput = Omit<Task, "_id" | "createdAt" | "updatedAt">;
