create table public.seersolar_panels (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 spec jsonb not null check (jsonb_typeof(spec)='object' and octet_length(spec::text)<=32768),
 file_path text check (file_path is null or file_path=owner_id::text||'/'||id::text||'.pdf'),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 primary key (owner_id,id)
);
create table public.seersolar_projects (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload ? 'inputs' and payload ? 'result' and octet_length(payload::text)<=1048576),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 primary key (owner_id,id)
);
create index seersolar_panels_owner_active on public.seersolar_panels(owner_id,archived,created_at desc);
create index seersolar_projects_owner_active on public.seersolar_projects(owner_id,archived,created_at desc);
alter table public.seersolar_panels enable row level security;
alter table public.seersolar_projects enable row level security;
revoke all on public.seersolar_panels, public.seersolar_projects from anon;
revoke all on public.seersolar_panels, public.seersolar_projects from authenticated;
grant select,insert,update on public.seersolar_panels, public.seersolar_projects to authenticated;
create policy panels_read_own on public.seersolar_panels for select to authenticated using ((select auth.uid())=owner_id);
create policy panels_insert_own on public.seersolar_panels for insert to authenticated with check ((select auth.uid())=owner_id);
create policy panels_update_own on public.seersolar_panels for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create policy projects_read_own on public.seersolar_projects for select to authenticated using ((select auth.uid())=owner_id);
create policy projects_insert_own on public.seersolar_projects for insert to authenticated with check ((select auth.uid())=owner_id);
create policy projects_update_own on public.seersolar_projects for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('seersolar-panel-files','seersolar-panel-files',false,10485760,array['application/pdf']);
create policy seersolar_files_read_own on storage.objects for select to authenticated using (bucket_id='seersolar-panel-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy seersolar_files_insert_own on storage.objects for insert to authenticated with check (bucket_id='seersolar-panel-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy seersolar_files_delete_own on storage.objects for delete to authenticated using (bucket_id='seersolar-panel-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
