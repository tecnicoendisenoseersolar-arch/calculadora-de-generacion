-- Shared workspace explicitly requested by the owner. Visitors use automatic anonymous Auth.
create unique index seersolar_projects_global_id on public.seersolar_projects(id);
create unique index seersolar_panels_global_id on public.seersolar_panels(id);
drop policy projects_read_own on public.seersolar_projects;
drop policy projects_update_own on public.seersolar_projects;
drop policy panels_read_own on public.seersolar_panels;
drop policy panels_update_own on public.seersolar_panels;
create policy projects_read_shared on public.seersolar_projects for select to authenticated using (true);
create policy projects_update_shared on public.seersolar_projects for update to authenticated using (true) with check (true);
create policy panels_read_shared on public.seersolar_panels for select to authenticated using (true);
create policy panels_update_shared on public.seersolar_panels for update to authenticated using (true) with check (true);
drop policy seersolar_files_read_own on storage.objects;
create policy seersolar_files_read_shared on storage.objects for select to authenticated using (bucket_id='seersolar-panel-files');
drop policy proposals_read_own on public.seersolar_proposals;
drop policy proposals_update_own on public.seersolar_proposals;
create policy proposals_read_shared on public.seersolar_proposals for select to authenticated using (true);
create policy proposals_update_shared on public.seersolar_proposals for update to authenticated using (true) with check (true);
create table public.seersolar_drafts (
 id uuid primary key,
 owner_id uuid not null references auth.users(id),
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=1048576),
 revision integer not null default 1,
 updated_at timestamptz not null default now()
);
create index seersolar_drafts_updated on public.seersolar_drafts(updated_at desc);
alter table public.seersolar_drafts enable row level security;
revoke all on public.seersolar_drafts from anon,authenticated;
grant select,insert,update on public.seersolar_drafts to authenticated;
create policy drafts_read_shared on public.seersolar_drafts for select to authenticated using (true);
create policy drafts_insert_shared on public.seersolar_drafts for insert to authenticated with check ((select auth.uid())=owner_id);
create policy drafts_update_shared on public.seersolar_drafts for update to authenticated using (true) with check (true);
create function public.seersolar_save_draft(draft_id uuid,draft_payload jsonb,expected_revision integer) returns integer
language plpgsql security invoker set search_path='' as $$
declare saved_revision integer;
begin
 if expected_revision=0 then
  insert into public.seersolar_drafts(id,owner_id,payload) values(draft_id,auth.uid(),draft_payload) on conflict(id) do nothing returning revision into saved_revision;
 else
  update public.seersolar_drafts set payload=draft_payload,revision=revision+1,updated_at=now() where id=draft_id and revision=expected_revision returning revision into saved_revision;
 end if;
 if saved_revision is null then raise exception 'DRAFT_CONFLICT'; end if;
 return saved_revision;
end $$;
revoke all on function public.seersolar_save_draft(uuid,jsonb,integer) from public;
grant execute on function public.seersolar_save_draft(uuid,jsonb,integer) to authenticated;
