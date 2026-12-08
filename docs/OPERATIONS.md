# Uniquest: running the live site

How to put Uniquest online, keep it healthy, and recover when something goes wrong. Written for
whoever looks after the live site. Build history and known limits are in [PROGRESS.md](PROGRESS.md).

---

## 1. Going live

### 1.1 Database (Supabase)

1. Run every file in `supabase/migrations` in the Supabase SQL Editor, **in name order**, skipping the
   ones already run. A file that is already live must never be edited; changes go in a new file.
2. Check that a new file ran: its functions answer in the API. For example, after
   `20261209090000_production_readiness.sql`, the Errors page under Admin opens without an error.
3. Open **Advisors** in the Supabase dashboard and run the Security and Performance advisors after each
   migration. Both should be empty or explained.

### 1.2 Hosting (Vercel)

1. Import the GitHub repository in Vercel. The framework is detected as Vite: build command
   `npm run build`, output folder `dist`.
2. Add the environment variables for **Production** and **Preview**:

   | Name                            | Value                                                    |
   | ------------------------------- | -------------------------------------------------------- |
   | `VITE_SUPABASE_URL`             | Supabase, Project Settings, API, Project URL             |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | The publishable key (`sb_publishable_...`), never secret |
   | `VITE_SITE_URL`                 | The public address, for example `https://uniquest.app`   |

3. Deploy. `vercel.json` already sends every page to the app, caches built files for a year and sets
   the security headers (section 2.2).
4. In Supabase, open Authentication, then URL Configuration. Set the **Site URL** to the public address
   and add `https://YOUR_DOMAIN/**` to the redirect URLs. Keep `http://localhost:5173/**` for
   development. Without this, sign-up and password emails open the wrong site.
5. In the reminder email setting (Admin, Settings), set the site address to the public address.

### 1.3 Before opening to real students

- A privacy policy and terms of use reviewed for the countries you serve (GDPR in Europe).
- A custom email provider (SMTP) in Supabase Authentication. The built-in one sends only a few emails
  an hour and is meant for testing.
- Backups switched on (section 4).
- At least two administrators, so one lost account doesn't lock the platform.

### 1.4 Checks on every change

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and every pull request:
formatting, lint, types, the 400+ unit and database tests, the production build, a dependency audit,
then the browser tests on desktop and mobile. Vercel also builds a preview of each pull request. Merge
only when both are green.

---

## 2. Security

### 2.1 What protects the data

- **Row Level Security on every table.** The browser holds only the publishable key; what each person
  can read or change is decided in the database, whatever the site does.
- **A standing security audit** (`tests/integration/security-audit.test.ts`) checks the whole database on
  every test run: every table has Row Level Security, every view runs with the reader's rights, every
  privileged function pins its search path, guests can run only a listed set of functions and write to
  nothing, guests read only the public catalogue, students change nothing in the catalogue and never see
  each other's rows. A new table or function without protection fails the build.
- **Secrets never reach the browser.** The OpenAI key is an Edge Function secret; the Resend key is in
  the Supabase Vault. Neither is in this repository or in Vercel.

### 2.2 Security headers (`vercel.json`)

| Header                     | Effect                                                                |
| -------------------------- | --------------------------------------------------------------------- |
| Content-Security-Policy    | Scripts only from the site itself; data only to the site and Supabase |
| Strict-Transport-Security  | Browsers always use HTTPS for two years                               |
| X-Frame-Options, CSP       | No other site can show Uniquest in a frame                            |
| X-Content-Type-Options     | Files are used only as what they say they are                         |
| Referrer-Policy            | Other sites see only the domain a visitor came from, not the page     |
| Permissions-Policy         | Camera, microphone, location, payment and USB are switched off        |
| Cross-Origin-Opener-Policy | Pages opened from Uniquest can't reach back into it                   |

The browser tests load the site under this exact policy and fail if anything is blocked. If a new
service is ever added (analytics, maps, a video host), add its address to the policy first.

### 2.3 If a key leaks

| Key                        | What to do                                                                  |
| -------------------------- | --------------------------------------------------------------------------- |
| Publishable key            | Nothing urgent: it is public by design and Row Level Security protects data |
| Secret or service role key | Supabase, Project Settings, API Keys: create a new one and delete the old   |
| Database password          | Supabase, Database settings: reset it, then update `SUPABASE_DB_URL`        |
| OpenAI key                 | Revoke it at platform.openai.com, add the new one to Edge Function secrets  |
| Resend key                 | Revoke it at resend.com, then `select vault.update_secret(...)`             |
| An administrator's account | Admin, Users: set them to Student; ask them to reset their password         |

---

## 3. Watching the live site

### 3.1 Errors visitors meet

The site reports unexpected errors itself; no outside service is involved.

- **Where:** Admin, Errors (administrators). One row per fault, with how often it happened, when it was
  first and last seen, the page, the release (the first 12 characters of the commit) and where in the
  code it happened.
- **What is kept:** only the message, the code location, the page path without its query and the
  release. Emails, sign-in tokens and codes are removed before anything is stored, and no account is
  linked to a report.
- **Limits:** each visit sends at most 10 reports and each fault once. The database accepts at most
  100 new faults an hour and 2,000 in total, so a flood can't fill it. Network drops, browser extensions
  and other browser noise are left out.
- **Closing:** Mark fixed when a fix is live. If the fault happens again it reopens by itself. Closed
  reports are removed after 90 days without a new occurrence.
- **After a release,** a visitor whose tab still runs the old version is moved to the new one once,
  instead of seeing an error.

### 3.2 Other places to look

| Where                                                                   | What it shows                                      |
| ----------------------------------------------------------------------- | -------------------------------------------------- |
| Vercel, project, Deployments and Logs                                   | Builds and deploys                                 |
| Supabase, Logs (API, Postgres, Auth)                                    | Refused requests, slow queries, sign-in problems   |
| Supabase, Edge Functions, `assistant`, Logs                             | Assistant failures and OpenAI errors               |
| Supabase, Reports                                                       | Database load, API traffic, storage use            |
| Admin, Data quality                                                     | Records that are overdue, incomplete or duplicated |
| `select * from cron.job_run_details order by start_time desc limit 20;` | Whether the daily jobs ran                         |

A free uptime monitor (for example UptimeRobot or Better Stack) pointed at the public address and at
`https://YOUR_PROJECT.supabase.co/rest/v1/` emails you when either stops answering.

### 3.3 Speed

Measured on the production build with an emulated mid-range phone on slow 4G (1.6 Mbit/s, 150 ms
latency, CPU four times slower), 2026-12-08:

| Page             | Largest content shown |
| ---------------- | --------------------- |
| `/universities`  | about 2.8 s           |
| `/programmes`    | about 2.7 s           |
| `/countries/...` | about 2.3 s           |
| `/` (home)       | about 3.3 s           |

Layout shift stays under 0.04 everywhere (Google's "good" limit is 0.1). Most of the time goes on
running the JavaScript on a slow phone, not on downloading it. The first download is about 205 kB of compressed
JavaScript; every other page loads its own piece when opened.

---

## 4. Backups and recovery

### 4.1 What Supabase keeps

On the **Free plan Supabase keeps no backups you can download**, and there is no point-in-time
recovery. The Pro plan keeps 7 days of daily backups; point-in-time recovery (restore to any moment,
about 2 minutes of data loss at worst) is a paid add-on. Sources: the Supabase
[backups guide](https://supabase.com/docs/guides/platform/backups) and
[Free plan FAQ](https://supabase.com/kb/faqs/platform/free-plan-backups).

### 4.2 Daily backups with GitHub Actions

`.github/workflows/backup.yml` dumps the database every night at 03:17 UTC, encrypts it and keeps it
for 30 days as a download on the workflow run. It does nothing until it is set up:

1. In Supabase, open **Connect** and copy the **Session pooler** connection string. Put the database
   password in it (reset the password first if you don't have it).
2. In GitHub, open the repository's Settings, then Secrets and variables, then Actions, and add:
   - `SUPABASE_DB_URL`: the connection string from step 1.
   - `BACKUP_PASSPHRASE`: a long random passphrase. **Keep a copy in your password manager**: without it
     no backup can be opened.
3. Open Actions, choose Database backup, and press Run workflow. The run should end with a file named
   `uniquest-YYYY-MM-DD` to download.

Each backup has three files, as Supabase recommends: `roles.sql`, `schema.sql` and `data.sql`. The data
includes accounts (`auth.users`), so treat a decrypted backup like the database itself: never commit
it, email it or leave it in a shared folder.

**Extra copy of the catalogue:** Admin, Universities (or Programmes, Scholarships), Export CSV. These
files can be imported again as drafts.

### 4.3 Restoring

Decrypt a backup first (Git Bash or any shell with gpg):

```sh
gpg --decrypt uniquest-2026-12-08.tar.gz.gpg > backup.tar.gz
tar -xzf backup.tar.gz
```

**Into a new Supabase project** (the usual case after data loss): create the project, copy its
Session pooler connection string, then run, with `psql` installed:

```sh
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file backup/roles.sql \
  --file backup/schema.sql \
  --command 'SET session_replication_role = replica' \
  --file backup/data.sql \
  --dbname "NEW_CONNECTION_STRING"
```

Then point Vercel's `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at the new project, redeploy,
redo Authentication URL Configuration (1.2 step 4), the Edge Function and its secrets, the Resend key in
the Vault and the daily schedule (PROGRESS.md, Phase 5 and Phase 7). Steps from the Supabase
[backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

**One table back to how it was** (someone deleted the wrong records): restore the backup into a new,
temporary project as above, export the rows you need from its Table Editor as CSV, and import them into
the live project.

### 4.4 How much can be lost, and how long it takes

| Setup                           | Data lost at worst | Time to restore |
| ------------------------------- | ------------------ | --------------- |
| Free plan with the daily backup | Up to 24 hours     | About an hour   |
| Pro plan daily backups          | Up to 24 hours     | Minutes         |
| Pro plan with point-in-time     | About 2 minutes    | Minutes         |

**Test a restore every three months**: restore the latest backup into a throwaway project, open it with
the site locally (`.env.local`), check a few universities and an account, then delete the project.

---

## 5. When something goes wrong

| Problem                                   | First step                                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A release broke the site                  | Vercel, Deployments: open the last good one and choose Instant Rollback                            |
| Pages load but show "Results unavailable" | Supabase status page and Logs; check the project isn't paused (Free plan)                          |
| A migration stopped with an error         | Read the error, fix the cause, and check what from the file already exists before running it again |
| Many new errors in Admin, Errors          | Check the release column: roll back if they started with the last release                          |
| Sign-up emails don't arrive               | Supabase Auth logs; the built-in sender's hourly limit (1.3)                                       |
| The assistant stops answering             | Its Edge Function logs; the OpenAI budget; switch it off in Admin, Settings                        |
| Data deleted by mistake                   | Section 4.3, one table back                                                                        |

Free plan projects are paused after about a week of inactivity. A paused project is restarted from the
Supabase dashboard; nothing is lost.
