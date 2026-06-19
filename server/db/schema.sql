-- Supabase / Postgres schema for XML Validator Portal
-- Run this in Supabase SQL editor or psql

-- enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- Users table (admins + regular users)
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  role text not null default 'user', -- 'admin' or 'user'
  password_hash text, -- optional if using server-side auth, prefer Supabase Auth
  created_at timestamptz not null default now()
);

-- Payment rails
create table if not exists rails (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now()
);

-- Message types for each rail
create table if not exists message_types (
  id uuid primary key default gen_random_uuid(),
  rail_id uuid not null references rails(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  unique (rail_id, name)
);

-- Schemas: XSDs stored as text; raw file path optional for object storage
create table if not exists schemas (
  id uuid primary key default gen_random_uuid(),
  rail_id uuid not null references rails(id) on delete cascade,
  message_type_id uuid references message_types(id) on delete cascade,
  version integer not null default 1,
  xsd_text text not null,
  file_path text,
  created_by uuid references users(id),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists schemas_rail_msg_idx on schemas(rail_id, message_type_id, is_active);

-- Rules: store parsed rules JSON and optional raw workbook path
create table if not exists rules (
  id uuid primary key default gen_random_uuid(),
  schema_id uuid references schemas(id) on delete cascade,
  rail_id uuid not null references rails(id) on delete cascade,
  message_type_id uuid references message_types(id) on delete cascade,
  version integer not null default 1,
  rules_json jsonb not null,
  file_path text,
  created_by uuid references users(id),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists rules_rail_msg_idx on rules(rail_id, message_type_id, is_active);

-- Validation logs
create table if not exists validation_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  rail_id uuid references rails(id),
  message_type_id uuid references message_types(id),
  schema_id uuid references schemas(id),
  rule_id uuid references rules(id),
  passed boolean not null,
  schema_errors jsonb,
  rule_errors jsonb,
  xml_summary text,
  created_at timestamptz not null default now()
);

-- Simple changelog for schemas and rules (audit)
create table if not exists changelog (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null, -- 'schema' or 'rules'
  entity_id uuid not null,
  action text not null, -- 'create','update','delete','activate'
  payload jsonb,
  performed_by uuid references users(id),
  performed_at timestamptz not null default now()
);
