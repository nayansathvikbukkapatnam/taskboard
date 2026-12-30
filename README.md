# Nayan's Taskboard

Personal daily task tracker for development work. One table, one user, backed by MongoDB Atlas.

Columns: Jira number, task details, priority, category, environment (Dev/Stage/Prod), location/unit, merged to dev, pull requests (one or more, each tied to a repo), status, reopened, merged to master, data fixed, comments. Each task also has long-form notes, opened from the notes icon at the end of its row.

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind)
- MongoDB Atlas via Mongoose
- Cookie session login (single user, credentials from env vars)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in:

   - `MONGODB_URI` – Atlas connection string (Database → Connect → Drivers). Include a database name in the path, e.g. `/taskboard`.
   - `AUTH_USER` / `AUTH_PASSWORD` – the login for the sign-in page.
   - Optional `NEXT_PUBLIC_JIRA_BASE_URL` and `NEXT_PUBLIC_PR_URL_TEMPLATE` (with `{repo}` and `{number}`) to make ticket and PR chips clickable.

3. Run it:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000, you will be redirected to the sign-in page. Use the credentials from `.env.local`. The session lasts 30 days or until you click Sign out.

## Usage

- Click "+ Add task" above the table, fill the blue row, then press Enter or Save. Escape or Cancel closes it.
- Click any text cell to edit it inline. Enter saves, Escape cancels.
- Priority, category and status are dropdowns; merged is a checkbox. Every change saves immediately.
- Filter by clicking a status chip, choosing a category, or searching. "Hide done" is on by default.
- The notes icon at the end of a row opens a dialog for longer text (cause, how to reproduce, fix). Cmd/Ctrl+Enter saves.
- The × at the end of a row deletes the task after a confirmation.
- PRs: click "+ PR" in a row, type a few letters of the repo, Enter, type the number, Enter. Each PR shows as a chip with an × to remove it. Repos you use most appear first.
- "+ Categories" and "+ Repos" in the header open a popup to add, rename or delete entries. Renaming updates every task that uses it. An entry in use cannot be deleted.

## Project layout

```
src/
  proxy.ts                 checks the session cookie, redirects to /login
  app/login/               sign-in page
  app/api/login/           POST sets the session cookie, DELETE clears it
  lib/auth.ts              session token derived from the credentials
  app/page.tsx             the board page
  app/api/tasks/           GET list, POST create
  app/api/tasks/[id]/      PATCH update, DELETE remove
  app/api/categories/      } GET list (seeds defaults once), POST create
  app/api/repos/           } [id]: PATCH rename (updates tasks), DELETE if unused
  lib/managedList.ts       shared CRUD behind both lists
  components/Board.tsx     app bar + manage popup + table
  components/ManageModal.tsx tabbed Categories / Repositories editor
  components/PrCell.tsx    PR chips and the repo picker
  components/TaskBoard.tsx table UI with inline editing
  lib/constants.ts         priority / status values, default categories and repos
  lib/mongodb.ts           cached Mongoose connection
  lib/validate.ts          whitelists incoming task fields
  models/Task.ts           task schema
  models/Category.ts       category schema
  models/Repo.ts           repo schema
```

Categories and repos are managed in the app. To change priorities or statuses, edit `src/lib/constants.ts`; the schema and UI both read from it.

## Deployment

Hosted on Vercel at https://taskboard-taupe-two.vercel.app (project `taskboard`).

- `MONGODB_URI`, `AUTH_USER` and `AUTH_PASSWORD` are set as Production environment variables in Vercel.
- Atlas must allow connections from anywhere (`0.0.0.0/0` under Network Access), because Vercel uses changing IPs.
- To redeploy after changes:

  ```bash
  npx vercel deploy --prod
  ```
