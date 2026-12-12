import postgres from 'postgres'

let client: postgres.Sql | undefined

/** One small connection per function instance. Returns null when DATABASE_URL is not set. */
export function getDb(): postgres.Sql | null {
  const url = process.env.DATABASE_URL
  if (!url) return null
  // prepare: false because the Supabase transaction pooler does not support named prepared statements.
  client ??= postgres(url, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 10 })
  return client
}
