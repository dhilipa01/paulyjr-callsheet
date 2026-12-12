import { Hono } from 'hono'
import { getDb } from './adapters/db.js'

const app = new Hono().basePath('/api')

app.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
  c.header('X-Robots-Tag', 'noindex, nofollow')
})

app.get('/health', async (c) => {
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev'
  const sql = getDb()
  if (!sql) return c.json({ ok: true, db: 'unconfigured', rls: null, version })

  try {
    // Both tables exist and have row-level security on.
    const [row] = await sql<{ rls: boolean }[]>`
      select (count(*) = 2 and coalesce(bool_and(relrowsecurity), false)) as rls
      from pg_class
      where relnamespace = 'public'::regnamespace
        and relname in ('sheets', 'share_tokens')`
    // The server connection must still be able to read despite RLS.
    await sql`select 1 from sheets limit 1`
    return c.json({ ok: true, db: 'up', rls: row?.rls ?? false, version })
  } catch (err) {
    console.error('health: database check failed', err instanceof Error ? err.name : 'unknown')
    return c.json({ ok: false, db: 'down', rls: null, version }, 503)
  }
})

app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Not found' } }, 404))

app.onError((err, c) => {
  console.error('unhandled error', err.name)
  return c.json({ error: { code: 'internal', message: 'Something went wrong' } }, 500)
})

export default app
