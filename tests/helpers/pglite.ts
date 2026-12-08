import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()

/**
 * A fresh Postgres (PGlite) with the pieces Supabase provides out of the box
 * (anon/authenticated roles, extensions schema, auth.users and auth.uid()),
 * then every migration in supabase/migrations applied in order.
 */
export async function createTestDatabase(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema extensions;
    grant usage on schema extensions to anon, authenticated;

    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text unique,
      email_confirmed_at timestamptz default now(),
      raw_user_meta_data jsonb not null default '{}',
      created_at timestamptz default now(),
      last_sign_in_at timestamptz
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;

    -- Supabase's default privileges: every new table is open to the API roles
    -- until a migration revokes it, so migrations must not rely on "no grant".
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `)
  const dir = join(ROOT, 'supabase', 'migrations')
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    try {
      await db.exec(readFileSync(join(dir, file), 'utf8'))
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`)
    }
  }
  return db
}

export async function loadSqlFixture(db: PGlite, name: string): Promise<void> {
  await db.exec(readFileSync(join(ROOT, 'tests', 'fixtures', name), 'utf8'))
}

/** Act as the database owner (migrations, service role). */
export async function asSuperuser(db: PGlite): Promise<void> {
  await db.exec(`reset role;
    select set_config('request.jwt.claim.sub', '', false), set_config('request.headers', '{}', false);`)
}

/**
 * Act as a signed-in user, exactly as PostgREST would. By default the request
 * carries the admin area's header; pass 'site' for normal browsing.
 */
export async function asUser(
  db: PGlite,
  userId: string,
  context: 'admin' | 'site' = 'admin',
): Promise<void> {
  const headers = context === 'admin' ? '{"x-uniquest-context":"admin"}' : '{}'
  await db.exec(`reset role;
    select set_config('request.jwt.claim.sub', '${userId}', false),
           set_config('request.headers', '${headers}', false);
    set role authenticated;`)
}

/** Act as a guest. */
export async function asAnon(db: PGlite): Promise<void> {
  await db.exec(`reset role;
    select set_config('request.jwt.claim.sub', '', false), set_config('request.headers', '{}', false);
    set role anon;`)
}
