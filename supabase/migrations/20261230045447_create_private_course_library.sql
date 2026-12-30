create table public.course_library (
  id text primary key,
  definition jsonb not null check (jsonb_typeof(definition) = 'object' and definition->>'id' = id),
  created_at timestamptz not null default now()
);
alter table public.course_library enable row level security;
revoke all on public.course_library from public, anon, authenticated;
grant select, insert on public.course_library to service_role;
