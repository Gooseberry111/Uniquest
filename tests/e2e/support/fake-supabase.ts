/**
 * A test-only stand-in for the Supabase API. Requests made by the real app are
 * translated to SQL and run in PGlite against the real migrations, with the
 * same role, user id and headers PostgREST would set. Row Level Security,
 * triggers and workflow functions are therefore the real thing; only the HTTP
 * layer is simulated, and only the parts of it the app uses.
 */
import type { PGlite, Transaction } from '@electric-sql/pglite'
import type { BrowserContext, Route } from '@playwright/test'
import { createTestDatabase } from '../../helpers/pglite'

export interface TestUser {
  id: string
  email: string
  name: string
  role: 'student' | 'editor' | 'reviewer' | 'admin'
}

export const PASSWORD = 'correct-horse-battery'

const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Unexpected identifier: ${name}`)
  return `"${name}"`
}

/** Split on commas that are not inside brackets or quotes. */
function splitTop(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let quoted = false
  let current = ''
  for (const ch of text) {
    if (ch === '"') quoted = !quoted
    else if (!quoted && ch === '(') depth++
    else if (!quoted && ch === ')') depth--
    if (ch === ',' && depth === 0 && !quoted) {
      out.push(current)
      current = ''
    } else current += ch
  }
  if (current) out.push(current)
  return out.map((s) => s.trim()).filter(Boolean)
}

interface ForeignKey {
  child: string
  column: string
  parent: string
  parent_column: string
}

const jwt = (user: TestUser) => {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 3600
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, role: 'authenticated', exp })}.c2ln`
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    '*, authorization, apikey, content-type, prefer, x-uniquest-context, x-client-info, accept-profile, content-profile, x-supabase-api-version, range',
  'access-control-allow-methods': '*, GET, POST, PATCH, DELETE, OPTIONS, HEAD',
  'access-control-expose-headers': 'content-range',
}

export class FakeSupabase {
  readonly db: PGlite
  private readonly users: readonly TestUser[]
  private readonly keys: readonly ForeignKey[]
  private queue: Promise<unknown> = Promise.resolve()

  private constructor(db: PGlite, users: readonly TestUser[], keys: readonly ForeignKey[]) {
    this.db = db
    this.users = users
    this.keys = keys
  }

  static async start(users: readonly TestUser[]): Promise<FakeSupabase> {
    const db = await createTestDatabase()
    for (const u of users) {
      await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
        u.id,
        u.email,
        JSON.stringify({ full_name: u.name }),
      ])
      if (u.role !== 'student')
        await db.query(`insert into public.user_roles (user_id, role) values ($1, $2)`, [
          u.id,
          u.role,
        ])
    }
    const { rows } = await db.query<ForeignKey>(`
      select c.conrelid::regclass::text as child, a.attname::text as column,
             c.confrelid::regclass::text as parent, pa.attname::text as parent_column
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = c.confkey[1]
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace`)
    const bare = (s: string) => s.replace(/^public\./, '')
    return new FakeSupabase(
      db,
      users,
      rows.map((r) => ({ ...r, child: bare(r.child), parent: bare(r.parent) })),
    )
  }

  async attach(context: BrowserContext): Promise<void> {
    await context.route(/\/(rest|auth)\/v1\//, (route) => this.handle(route))
  }

  async stop(): Promise<void> {
    await this.queue.catch(() => {})
    await this.db.close()
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request()
    const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
      route.fulfill({
        status,
        headers: { ...CORS, 'content-type': 'application/json', ...headers },
        body: body === undefined ? '' : JSON.stringify(body),
      })
    if (request.method() === 'OPTIONS') return reply(200, undefined)

    const url = new URL(request.url())
    if (url.pathname.includes('/auth/v1/')) return this.auth(route, url, reply)

    const path = url.pathname.split('/rest/v1/')[1] ?? ''
    const headers = request.headers()
    const body = request.postData() ? (JSON.parse(request.postData()!) as unknown) : null
    const token = headers.authorization?.replace('Bearer ', '') ?? ''
    const user = this.users.find((u) => {
      try {
        return (
          JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()).sub === u.id
        )
      } catch {
        return false
      }
    })

    // PGlite has one connection: run requests one at a time, each in a transaction.
    const job = this.queue.then(() =>
      this.db.transaction(async (tx) => {
        await tx.query(
          `select set_config('request.jwt.claim.sub', $1, true), set_config('request.headers', $2, true)`,
          [user?.id ?? '', JSON.stringify(headers)],
        )
        await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
        return path.startsWith('rpc/')
          ? {
              data: await this.rpc(tx, path.slice(4), (body ?? {}) as Record<string, unknown>),
              total: null,
            }
          : this.table(tx, request.method(), path, url.searchParams, headers, body)
      }),
    )
    this.queue = job.catch(() => {})

    try {
      const { data, total } = await job
      const extra: Record<string, string> =
        total === null
          ? {}
          : { 'content-range': `0-${Math.max(0, (data as unknown[]).length - 1)}/${total}` }
      if (headers.accept?.includes('vnd.pgrst.object') && Array.isArray(data)) {
        return data.length === 1
          ? reply(200, data[0], extra)
          : reply(406, {
              code: 'PGRST116',
              message: 'Not a single row',
              details: `${data.length} rows`,
              hint: null,
            })
      }
      return reply(
        request.method() === 'POST' && !path.startsWith('rpc/') ? 201 : 200,
        data ?? null,
        extra,
      )
    } catch (error) {
      const e = error as { code?: string; message: string; detail?: string }
      return reply(e.code === '42501' ? 403 : 400, {
        code: e.code ?? 'XX000',
        message: e.message,
        details: e.detail ?? null,
        hint: null,
      })
    }
  }

  private auth(
    route: Route,
    url: URL,
    reply: (s: number, b: unknown) => Promise<void>,
  ): Promise<void> {
    const endpoint = url.pathname.split('/auth/v1/')[1]
    if (endpoint === 'token') {
      const { email, password } = route.request().postDataJSON() as {
        email?: string
        password?: string
      }
      const user = this.users.find((u) => u.email === email)
      if (!user || password !== PASSWORD)
        return reply(400, {
          code: 'invalid_credentials',
          error_code: 'invalid_credentials',
          msg: 'Invalid login credentials',
        })
      return reply(200, {
        access_token: jwt(user),
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'refresh',
        user: {
          id: user.id,
          aud: 'authenticated',
          role: 'authenticated',
          email: user.email,
          app_metadata: {},
          user_metadata: { full_name: user.name },
          created_at: new Date().toISOString(),
        },
      })
    }
    return reply(endpoint === 'logout' ? 204 : 404, endpoint === 'logout' ? undefined : {})
  }

  private async rpc(
    tx: Transaction,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const { rows } = await tx.query<{ names: string[] | null; types: string[]; retset: boolean }>(
      `select p.proargnames as names, p.proretset as retset,
              array(select format_type(t, null) from unnest(p.proargtypes::oid[]) with ordinality x(t, i) order by i) as types
         from pg_proc p where p.proname = $1 and p.pronamespace = 'public'::regnamespace`,
      [name],
    )
    const fn = rows[0]
    if (!fn) throw Object.assign(new Error(`No function ${name}`), { code: 'PGRST202' })
    const params: unknown[] = []
    const list = Object.entries(args).map(([key, value]) => {
      const type = fn.types[fn.names?.indexOf(key) ?? -1]
      if (!type) throw Object.assign(new Error(`No argument ${key}`), { code: 'PGRST202' })
      params.push(
        value === null
          ? null
          : Array.isArray(value)
            ? `{${value.map((v) => JSON.stringify(String(v))).join(',')}}`
            : String(value),
      )
      return `${ident(key)} => $${params.length}::text::${type}`
    })
    const call = `public.${ident(name)}(${list.join(', ')})`
    const sql = fn.retset
      ? `select coalesce(json_agg(t), '[]') as data from ${call} t`
      : `select to_json(${call}) as data`
    return (await tx.query<{ data: unknown }>(sql, params)).rows[0]!.data
  }

  /** Column list for a `select=` value, including embedded related tables. */
  private columns(table: string, alias: string, select: string, depth = 1): string {
    return splitTop(select)
      .map((item) => {
        const embed = /^(?:([a-z_0-9]+):)?([a-z_0-9]+)\((.*)\)$/s.exec(item)
        if (!embed) return item === '*' ? `${alias}.*` : `${alias}.${ident(item)}`
        const [, label, target, inner] = embed as unknown as [
          string,
          string | undefined,
          string,
          string,
        ]
        const a = `e${depth}`
        const toOne = this.keys.filter((k) => k.child === table && k.parent === target)
        const toMany = this.keys.filter((k) => k.child === target && k.parent === table)
        if (toOne.length + toMany.length !== 1)
          throw new Error(`Ambiguous or missing relationship ${table} -> ${target}`)
        const cols = this.columns(target, a, inner, depth + 1)
        const from = `select ${cols} from public.${ident(target)} ${a}`
        const sql = toOne[0]
          ? `(select row_to_json(x) from (${from} where ${a}.${ident(toOne[0].parent_column)} = ${alias}.${ident(toOne[0].column)}) x)`
          : `(select coalesce(json_agg(x), '[]') from (${from} where ${a}.${ident(toMany[0]!.column)} = ${alias}.${ident(toMany[0]!.parent_column)}) x)`
        return `${sql} as ${ident(label ?? target)}`
      })
      .join(', ')
  }

  private filters(params: URLSearchParams, values: unknown[]): string {
    const condition = (column: string, expression: string): string => {
      const dot = expression.indexOf('.')
      const op = expression.slice(0, dot)
      const raw = expression.slice(dot + 1)
      const col = `t.${ident(column)}::text`
      const bind = (v: unknown) => `$${values.push(v)}`
      if (op === 'eq') return `${col} = ${bind(raw)}`
      if (op === 'ilike') return `${col} ilike ${bind(raw)}`
      if (op === 'in')
        return `${col} = any (${bind(splitTop(raw.slice(1, -1)).map((v) => v.replace(/^"|"$/g, '')))}::text[])`
      throw new Error(`Filter not supported by the test server: ${op}`)
    }
    const parts: string[] = []
    for (const [key, value] of params) {
      if (['select', 'order', 'limit', 'offset', 'columns'].includes(key)) continue
      if (key === 'or') {
        const any = splitTop(value.slice(1, -1)).map((f) => {
          const i = f.indexOf('.')
          return condition(f.slice(0, i), f.slice(i + 1))
        })
        parts.push(`(${any.join(' or ')})`)
      } else parts.push(condition(key, value))
    }
    return parts.length ? `where ${parts.join(' and ')}` : ''
  }

  private async table(
    tx: Transaction,
    method: string,
    table: string,
    params: URLSearchParams,
    headers: Record<string, string>,
    body: unknown,
  ): Promise<{ data: unknown; total: number | null }> {
    const name = `public.${ident(table)}`
    const select = (params.get('select') ?? '*').replace(/\s/g, '')
    const prefer = headers.prefer ?? ''
    const values: unknown[] = []

    if (method === 'GET') {
      const where = this.filters(params, values)
      const order = (params.get('order') ?? '')
        .split(',')
        .filter(Boolean)
        .map((o) => {
          const [column, ...mods] = o.split('.')
          const nulls = mods.includes('nullsfirst')
            ? ' nulls first'
            : mods.includes('nullslast')
              ? ' nulls last'
              : ''
          return `t.${ident(column!)} ${mods.includes('desc') ? 'desc' : 'asc'}${nulls}`
        })
      const sql = `select ${this.columns(table, 't', select)} from ${name} t ${where}
        ${order.length ? `order by ${order.join(', ')}` : ''}
        limit ${Number(params.get('limit') ?? 1000)} offset ${Number(params.get('offset') ?? 0)}`
      const { rows } = await tx.query<{ data: unknown[] }>(
        `select coalesce(json_agg(r), '[]') as data from (${sql}) r`,
        values,
      )
      const total = prefer.includes('count=exact')
        ? Number(
            (
              await tx.query<{ n: number }>(
                `select count(*)::int as n from ${name} t ${where}`,
                values,
              )
            ).rows[0]!.n,
          )
        : null
      return { data: rows[0]!.data, total }
    }

    // As in PostgREST, rows are returned (and so must be readable) only on request.
    const returning = prefer.includes('return=representation')
    const finish = async (sql: string) => {
      if (!returning) {
        await tx.query(sql, values)
        return { data: null, total: null }
      }
      const cols = splitTop(select)
        .map((c) => (c === '*' ? '*' : ident(c)))
        .join(', ')
      const { rows } = await tx.query<{ data: unknown }>(
        `with w as (${sql} returning ${sql.startsWith('insert') ? '*' : 't.*'}) select coalesce(json_agg(r), '[]') as data from (select ${cols} from w) r`,
        values,
      )
      return { data: rows[0]!.data, total: null }
    }

    if (method === 'DELETE') return finish(`delete from ${name} t ${this.filters(params, values)}`)

    const records = (Array.isArray(body) ? body : [body]) as Record<string, unknown>[]
    const columns = Object.keys(records[0] ?? {}).map(ident)
    values.push(JSON.stringify(records))
    const source = `json_populate_recordset(null::${name}, $1::text::json)`
    if (method === 'POST')
      return finish(
        `insert into ${name} (${columns.join(', ')}) select ${columns.join(', ')} from ${source}`,
      )
    return finish(
      `update ${name} t set ${columns.map((c) => `${c} = s.${c}`).join(', ')} from ${source} s ${this.filters(params, values)}`,
    )
  }
}
