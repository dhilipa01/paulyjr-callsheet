-- PaulyJr call sheet. Two tables: the app always loads and saves a whole sheet.
-- doc     = public content (shape in examples/seed.json, sheet.doc)
-- private = phones and emails keyed by person id. Only privileged/edit tokens ever select it.
-- Times are integer minutes from 00:00 of the sheet date (0..2879) so night shoots sort correctly.

create table sheets (
  id         uuid primary key default gen_random_uuid(),
  rev        int  not null default 1,
  doc        jsonb not null check (jsonb_typeof(doc) = 'object'     and pg_column_size(doc) < 200000),
  private    jsonb not null default '{}' check (jsonb_typeof(private) = 'object' and pg_column_size(private) < 50000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table share_tokens (
  id         uuid primary key default gen_random_uuid(),
  sheet_id   uuid not null references sheets(id) on delete cascade,
  tier       text not null check (tier in ('view', 'priv', 'edit')),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),  -- sha256 of the 128-bit token; token itself is never stored
  uses_left  int check (uses_left >= 0),                                   -- null = unlimited
  expires_at timestamptz,
  revoked_at timestamptz,
  label      text check (char_length(label) <= 60),
  created_at timestamptz not null default now()
);
create index on share_tokens (sheet_id);

-- Only our server (service role) touches these. No policies = anon/authenticated get nothing.
alter table sheets        enable row level security;
alter table share_tokens  enable row level security;
revoke all on sheets, share_tokens from anon, authenticated;

-- Atomic token check + one-time consume (server runs this with the hash of the presented token):
-- update share_tokens set uses_left = uses_left - 1
-- where token_hash = $1 and revoked_at is null
--   and (expires_at is null or expires_at > now())
--   and (uses_left is null or uses_left > 0)
-- returning sheet_id, tier;
-- Note: unlimited tokens (uses_left null) are not decremented by this statement; the server may
-- run a plain select for them. Edits use optimistic locking: update sheets ... where id = $1 and rev = $2.

-- File attachments (PDF, PNG, JPEG, max 2 MB, max 8 per sheet; the server enforces the limits and
-- checks the type from the leading bytes). Metadata also sits in sheets.doc.attachments.
-- Idempotent: safe to run again. Same lock-down as the other tables: RLS on, no policies.
create table if not exists sheet_files (
  id         uuid primary key,
  sheet_id   uuid not null references sheets(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  type       text not null check (type in ('application/pdf', 'image/png', 'image/jpeg')),
  size       int  not null check (size between 1 and 2097152),
  bytes      bytea not null check (octet_length(bytes) = size),
  created_at timestamptz not null default now()
);
create index if not exists sheet_files_sheet_id_idx on sheet_files (sheet_id);
alter table sheet_files enable row level security;
revoke all on sheet_files from anon, authenticated;
