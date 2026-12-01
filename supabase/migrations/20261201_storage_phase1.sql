-- Migracion aprobada y aplicada el 1 de diciembre de 2026.
-- Modulo Baterias y Autonomia, Fase 1.
-- Solo crea entidades nuevas. No altera proyectos, paneles ni borradores solares.
-- Conserva el espacio compartido autorizado: acceso de usuarios autenticados
-- automaticamente por Supabase, incluidos visitantes anonimos de la aplicacion.

begin;

create table public.seersolar_storage_studies (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete restrict,
 solar_project_id uuid references public.seersolar_projects(id) on delete restrict,
 title text not null check (length(btrim(title)) between 1 and 100),
 objective text not null check (objective in ('backup','night','hybrid','off_grid')),
 context jsonb not null default '{}'::jsonb
  check (jsonb_typeof(context)='object' and octet_length(context::text)<=32768),
 archived boolean not null default false,
 created_at timestamptz not null default now()
);
create index seersolar_storage_studies_project
 on public.seersolar_storage_studies(solar_project_id,archived,created_at desc);

create table public.seersolar_storage_scenarios (
 id uuid primary key default gen_random_uuid(),
 study_id uuid not null references public.seersolar_storage_studies(id) on delete restrict,
 owner_id uuid not null references auth.users(id) on delete restrict,
 label text not null check (length(btrim(label)) between 1 and 100),
 schema_version integer not null default 1 check (schema_version=1),
 -- Incluye campos incompletos, paso del formulario e hipotesis manuales.
 inputs jsonb not null default '{}'::jsonb
  check (jsonb_typeof(inputs)='object' and octet_length(inputs::text)<=131072),
 revision integer not null default 1 check (revision>0),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index seersolar_storage_scenarios_study
 on public.seersolar_storage_scenarios(study_id,archived,updated_at desc);

create table public.seersolar_storage_runs (
 id uuid primary key default gen_random_uuid(),
 scenario_id uuid not null references public.seersolar_storage_scenarios(id) on delete restrict,
 scenario_revision integer not null check (scenario_revision>0),
 recorded_by uuid not null references auth.users(id) on delete restrict,
 engine_version text not null check (length(btrim(engine_version)) between 1 and 40),
 -- Instantaneas independientes de posteriores cambios en formularios o fichas.
 inputs_snapshot jsonb not null
  check (jsonb_typeof(inputs_snapshot)='object' and octet_length(inputs_snapshot::text)<=131072),
 results_snapshot jsonb not null
  check (jsonb_typeof(results_snapshot)='object' and octet_length(results_snapshot::text)<=262144),
 assumptions jsonb not null default '[]'::jsonb
  check (jsonb_typeof(assumptions)='array' and octet_length(assumptions::text)<=32768),
 created_at timestamptz not null default now()
);
create index seersolar_storage_runs_scenario
 on public.seersolar_storage_runs(scenario_id,created_at desc);

alter table public.seersolar_storage_studies enable row level security;
alter table public.seersolar_storage_scenarios enable row level security;
alter table public.seersolar_storage_runs enable row level security;
revoke all on public.seersolar_storage_studies,
 public.seersolar_storage_scenarios,public.seersolar_storage_runs from anon,authenticated;
grant select,insert,update on public.seersolar_storage_studies,
 public.seersolar_storage_scenarios to authenticated;
-- Resultados historicos: solo lectura y anadir. Sin UPDATE ni DELETE desde la app.
grant select,insert on public.seersolar_storage_runs to authenticated;

create policy storage_studies_read_shared
 on public.seersolar_storage_studies for select to authenticated using (true);
create policy storage_studies_insert_creator
 on public.seersolar_storage_studies for insert to authenticated
 with check ((select auth.uid())=owner_id);
create policy storage_studies_update_shared
 on public.seersolar_storage_studies for update to authenticated
 using (true) with check (true);

create policy storage_scenarios_read_shared
 on public.seersolar_storage_scenarios for select to authenticated using (true);
create policy storage_scenarios_insert_creator
 on public.seersolar_storage_scenarios for insert to authenticated
 with check ((select auth.uid())=owner_id and exists (
  select 1 from public.seersolar_storage_studies s
  where s.id=study_id and not s.archived
 ));
create policy storage_scenarios_update_shared
 on public.seersolar_storage_scenarios for update to authenticated
 using (true) with check (true);

create policy storage_runs_read_shared
 on public.seersolar_storage_runs for select to authenticated using (true);
create policy storage_runs_append_creator
 on public.seersolar_storage_runs for insert to authenticated
 with check ((select auth.uid())=recorded_by and exists (
  select 1 from public.seersolar_storage_scenarios s
  where s.id=scenario_id and not s.archived and s.revision>=scenario_revision
  and exists (select 1 from public.seersolar_storage_studies t
   where t.id=s.study_id and not t.archived)
 ));

create function public.seersolar_save_storage_scenario(
 scenario_id uuid,expected_revision integer,scenario_inputs jsonb,scenario_label text
) returns integer
language plpgsql security invoker set search_path='' as $$
declare saved_revision integer;
begin
 update public.seersolar_storage_scenarios s
 set inputs=scenario_inputs,label=scenario_label,
  revision=s.revision+1,updated_at=now()
 where s.id=scenario_id and s.revision=expected_revision and not s.archived
  and exists (select 1 from public.seersolar_storage_studies t
   where t.id=s.study_id and not t.archived)
 returning s.revision into saved_revision;
 if saved_revision is null then raise exception 'STORAGE_SCENARIO_CONFLICT'; end if;
 return saved_revision;
end $$;
revoke all on function public.seersolar_save_storage_scenario(uuid,integer,jsonb,text)
 from public;
grant execute on function public.seersolar_save_storage_scenario(uuid,integer,jsonb,text)
 to authenticated;

create function public.seersolar_archive_storage_study(storage_study_id uuid)
 returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.seersolar_storage_studies set archived=true where id=storage_study_id;
 update public.seersolar_storage_scenarios
 set archived=true,revision=revision+1,updated_at=now()
 where study_id=storage_study_id and not archived;
end $$;
revoke all on function public.seersolar_archive_storage_study(uuid) from public;
grant execute on function public.seersolar_archive_storage_study(uuid) to authenticated;

commit;
