create table public.notification_settings (
  id integer primary key check (id = 1),
  paused boolean not null default false
);
alter table public.notification_settings enable row level security;
revoke all on table public.notification_settings from public, anon, authenticated;
grant select, update on table public.notification_settings to service_role;
insert into public.notification_settings (id, paused) values (1, false);
