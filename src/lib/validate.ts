import { PRIORITIES, STATUSES, type TaskInput } from "./constants";

const STRING_FIELDS = ["jiraKey", "details", "prNumber", "category", "comments"] as const;

/** Keep only known fields, with light type checks. Unknown keys are dropped. */
export function pickTaskFields(body: unknown): Partial<TaskInput> {
  if (!body || typeof body !== "object") return {};
  const src = body as Record<string, unknown>;
  const out: Partial<TaskInput> = {};

  for (const key of STRING_FIELDS) {
    if (typeof src[key] === "string") out[key] = (src[key] as string).trim();
  }
  if (typeof src.priority === "string" && (PRIORITIES as readonly string[]).includes(src.priority)) {
    out.priority = src.priority as TaskInput["priority"];
  }
  if (typeof src.status === "string" && (STATUSES as readonly string[]).includes(src.status)) {
    out.status = src.status as TaskInput["status"];
  }
  if (typeof src.mergedToMaster === "boolean") out.mergedToMaster = src.mergedToMaster;

  return out;
}

/** Normalises a category name from a request body; null if unusable. */
export function pickCategoryName(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const name = (body as Record<string, unknown>).name;
  if (typeof name !== "string") return null;
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length > 40) return null;
  return trimmed;
}
