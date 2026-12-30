export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;
export const STATUSES = ["To Do", "In Progress", "In Review", "Blocked", "Done"] as const;
export const ENVIRONMENTS = ["Dev", "Stage", "Prod"] as const;

/** Seeded into their collections the first time they are read while empty. */
export const DEFAULT_CATEGORIES = ["Bug", "Feature", "Tech Debt", "Chore", "Research"];
export const DEFAULT_REPOS = [
  "storage-backend",
  "storage-manager",
  "auth-server",
  "data-loader",
  "storage-backend-scheduler",
  "storage-customer",
  "document-services",
  "clearent-services",
  "storage-admin",
  "gate-software-client",
  "docusign-service",
  "storage-frontend",
  "bid-ui",
  "storage-email-notifications",
  "payment-services",
  "bid-services",
  "bid-auth-server",
  "gate-software-server",
  "storage-events",
  "login-themes",
];

export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
export type Environment = (typeof ENVIRONMENTS)[number] | "";

/** A named item in a managed list (categories, repos). */
export interface NamedItem {
  _id: string;
  name: string;
}

export interface PullRequest {
  repo: string;
  number: string;
}

export interface Task {
  _id: string;
  jiraKey: string;
  details: string;
  priority: Priority;
  category: string;
  environment: Environment;
  location: string;
  prs: PullRequest[];
  mergedToDev: boolean;
  status: Status;
  reopened: boolean;
  mergedToMaster: boolean;
  dataFixed: boolean;
  comments: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskInput = Omit<Task, "_id" | "createdAt" | "updatedAt">;
