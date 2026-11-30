create table public.seersolar_proposals (
 token uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid not null,
 snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=32768),
 revoked boolean not null default false,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '90 days'
);
create index seersolar_proposals_owner on public.seersolar_proposals(owner_id,project_id);
alter table public.seersolar_proposals enable row level security;
revoke all on public.seersolar_proposals from anon,authenticated;
grant select,insert,update on public.seersolar_proposals to authenticated;
create policy proposals_read_own on public.seersolar_proposals for select to authenticated using ((select auth.uid())=owner_id);
create policy proposals_insert_own on public.seersolar_proposals for insert to authenticated with check ((select auth.uid())=owner_id);
create policy proposals_update_own on public.seersolar_proposals for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create function public.seersolar_read_proposal(proposal_token uuid) returns jsonb
language sql stable security definer set search_path=''
as $$ select snapshot from public.seersolar_proposals where token=proposal_token and not revoked and expires_at>now() $$;
revoke all on function public.seersolar_read_proposal(uuid) from public;
grant execute on function public.seersolar_read_proposal(uuid) to anon,authenticated;
