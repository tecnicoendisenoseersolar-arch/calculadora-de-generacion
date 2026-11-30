alter table public.seersolar_drafts add column archived boolean not null default false;
create or replace function public.seersolar_save_draft(draft_id uuid,draft_payload jsonb,expected_revision integer) returns integer
language plpgsql security invoker set search_path='' as $$
declare saved_revision integer;
begin
 if expected_revision=0 then
  insert into public.seersolar_drafts(id,owner_id,payload) values(draft_id,auth.uid(),draft_payload) on conflict(id) do nothing returning revision into saved_revision;
 else
  update public.seersolar_drafts set payload=draft_payload,revision=revision+1,updated_at=now() where id=draft_id and revision=expected_revision and not archived returning revision into saved_revision;
 end if;
 if saved_revision is null then raise exception 'DRAFT_CONFLICT'; end if;
 return saved_revision;
end $$;
create function public.seersolar_archive_project(project_id uuid) returns void
language plpgsql security invoker set search_path='' as $$
begin
 update public.seersolar_projects set archived=true where id=project_id;
 update public.seersolar_drafts set archived=true,revision=revision+1 where id=project_id;
end $$;
revoke all on function public.seersolar_archive_project(uuid) from public;
grant execute on function public.seersolar_archive_project(uuid) to authenticated;
