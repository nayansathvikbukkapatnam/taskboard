import { ENVIRONMENTS, PRIORITIES, STATUSES, type PullRequest, type TaskInput } from "./constants";

const STRING_FIELDS = ["jiraKey", "details", "category", "comments", "location", "notes"] as const;
const MAX_PRS = 20;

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
  if (typeof src.environment === "string" && (src.environment === "" || (ENVIRONMENTS as readonly string[]).includes(src.environment))) {
    out.environment = src.environment as TaskInput["environment"];
  }
  if (typeof src.dataFixed === "boolean") out.dataFixed = src.dataFixed;
  if (typeof src.mergedToDev === "boolean") out.mergedToDev = src.mergedToDev;
  if (typeof src.reopened === "boolean") out.reopened = src.reopened;
  if (typeof src.mergedToMaster === "boolean") out.mergedToMaster = src.mergedToMaster;
  if (Array.isArray(src.prs)) out.prs = pickPrs(src.prs);

  return out;
}

/** Normalises a list of {repo, number}; drops malformed entries and duplicates. */
export function pickPrs(list: unknown[]): PullRequest[] {
  const out: PullRequest[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const { repo, number } = item as Record<string, unknown>;
    if (typeof repo !== "string" || typeof number !== "string") continue;
    const r = repo.trim();
    const n = number.trim().replace(/^#/, "");
    if (!r || !n || n.length > 20 || r.length > 80) continue;
    const key = `${r}#${n}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ repo: r, number: n });
    if (out.length >= MAX_PRS) break;
  }
  return out;
}

/** Normalises a name from a request body for a managed list; null if unusable. */
export function pickName(body: unknown, maxLen = 80): string | null {
  if (!body || typeof body !== "object") return null;
  const name = (body as Record<string, unknown>).name;
  if (typeof name !== "string") return null;
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}
