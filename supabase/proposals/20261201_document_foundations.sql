-- PROPUESTA VERSIONADA. NO APLICADA. No mover a migrations ni ejecutar en produccion sin aprobacion.
-- Fase 1: borradores compartidos, responsables identificados y recursos privados.
begin;
create schema if not exists seersolar_private;
revoke all on schema seersolar_private from public;
grant usage on schema seersolar_private to authenticated;

create table public.seersolar_document_professionals (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 100),
 title text not null, college text not null default '', position text not null default '', active boolean not null default true,
 revision integer not null default 1 check(revision>0), created_at timestamptz not null default now()
);
create table public.seersolar_document_members (
 user_id uuid primary key references auth.users(id) on delete restrict,
 role text not null check(role in ('admin','reviewer','signer')),
 professional_id uuid references public.seersolar_document_professionals(id) on delete restrict,
 active boolean not null default true, created_at timestamptz not null default now(),
 check(role<>'signer' or professional_id is not null)
);
-- Rol administrado por un operador de confianza. Nunca por user_metadata ni autoinscripcion.
create function seersolar_private.document_role(allowed_roles text[],person uuid default null)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null
 and coalesce(auth.jwt()->>'is_anonymous','true')='false'
 and exists(select 1 from public.seersolar_document_members m
 where m.user_id=auth.uid() and m.active and m.role=any(allowed_roles)
 and (person is null or m.role='admin' or m.professional_id=person));
$$;
revoke all on function seersolar_private.document_role(text[],uuid) from public;
grant execute on function seersolar_private.document_role(text[],uuid) to authenticated;

create table public.seersolar_document_profiles (
 id uuid primary key default gen_random_uuid(), version integer not null unique check(version>0),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=65536),
 created_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default now()
);
create table public.seersolar_document_signatures (
 id uuid primary key default gen_random_uuid(), professional_id uuid not null references public.seersolar_document_professionals(id) on delete restrict,
 version integer not null check(version>0), object_path text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 created_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default now(),
 unique(professional_id,version)
);
create table public.seersolar_technical_documents (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete restrict,
 solar_project_id uuid references public.seersolar_projects(id) on delete restrict,
 profile_id uuid not null references public.seersolar_document_profiles(id) on delete restrict,
 kind text not null check(kind in ('red','zero','location')), state text not null default 'draft' check(state='draft'),
 -- La fase 1 no habilita aprobado ni emitido. Nunca guardar firmas, NIC ni detalles reservados en este JSON.
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=65536
 and payload-array['id','revision','profileId','kind','title','description','lat','lon','distributor','existingEdenorte','date','professionalId','drafterId','source','notes','updatedAt']='{}'::jsonb),
 revision integer not null default 1 check(revision>0), archived boolean not null default false,
 updated_at timestamptz not null default now()
);
create table public.seersolar_document_private_data (
 document_id uuid primary key references public.seersolar_technical_documents(id) on delete restrict,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=32768),
 updated_by uuid not null references auth.users(id) on delete restrict
);
create table public.seersolar_document_versions (
 id uuid primary key default gen_random_uuid(), document_id uuid not null references public.seersolar_technical_documents(id) on delete restrict,
 document_revision integer not null check(document_revision>0),
 profile_id uuid not null references public.seersolar_document_profiles(id) on delete restrict,
 signature_id uuid references public.seersolar_document_signatures(id) on delete restrict,
 authorized_by uuid references auth.users(id) on delete restrict,
 created_by uuid not null references auth.users(id) on delete restrict,
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=4194304),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'), created_at timestamptz not null default now(),
 check((signature_id is null and authorized_by is null) or (signature_id is not null and authorized_by is not null))
);
create index document_versions_parent on public.seersolar_document_versions(document_id,created_at desc);
create index technical_documents_project on public.seersolar_technical_documents(solar_project_id,updated_at desc);

alter table public.seersolar_document_members enable row level security;
alter table public.seersolar_document_profiles enable row level security;
alter table public.seersolar_document_professionals enable row level security;
alter table public.seersolar_document_signatures enable row level security;
alter table public.seersolar_technical_documents enable row level security;
alter table public.seersolar_document_private_data enable row level security;
alter table public.seersolar_document_versions enable row level security;
revoke all on public.seersolar_document_members,public.seersolar_document_profiles,
 public.seersolar_document_professionals,public.seersolar_document_signatures,
 public.seersolar_technical_documents,public.seersolar_document_private_data,public.seersolar_document_versions from anon,authenticated;
grant select on public.seersolar_document_members to authenticated;
grant select,insert on public.seersolar_document_profiles,public.seersolar_document_signatures,public.seersolar_document_versions to authenticated;
grant select,insert,update on public.seersolar_document_professionals,public.seersolar_technical_documents,public.seersolar_document_private_data to authenticated;
create policy document_members_self on public.seersolar_document_members for select to authenticated using(user_id=(select auth.uid()));
create policy document_profiles_read on public.seersolar_document_profiles for select to authenticated using(true);
create policy document_profiles_append on public.seersolar_document_profiles for insert to authenticated
 with check(created_by=(select auth.uid()) and seersolar_private.document_role(array['admin']));
create policy document_professionals_read on public.seersolar_document_professionals for select to authenticated using(true);
create policy document_professionals_insert on public.seersolar_document_professionals for insert to authenticated with check(seersolar_private.document_role(array['admin']));
create policy document_professionals_update on public.seersolar_document_professionals for update to authenticated
 using(seersolar_private.document_role(array['admin'])) with check(seersolar_private.document_role(array['admin']));
create policy technical_documents_read on public.seersolar_technical_documents for select to authenticated using(true);
create policy technical_documents_insert on public.seersolar_technical_documents for insert to authenticated with check(owner_id=(select auth.uid()) and state='draft');
create policy technical_documents_update on public.seersolar_technical_documents for update to authenticated using(true) with check(state='draft');
create policy document_private_read on public.seersolar_document_private_data for select to authenticated using(seersolar_private.document_role(array['admin','reviewer','signer']));
create policy document_private_insert on public.seersolar_document_private_data for insert to authenticated with check(updated_by=(select auth.uid()) and seersolar_private.document_role(array['admin','reviewer','signer']));
create policy document_private_update on public.seersolar_document_private_data for update to authenticated
 using(seersolar_private.document_role(array['admin','reviewer','signer']))
 with check(updated_by=(select auth.uid()) and seersolar_private.document_role(array['admin','reviewer','signer']));
create policy document_signatures_read on public.seersolar_document_signatures for select to authenticated using(seersolar_private.document_role(array['admin','signer'],professional_id));
create policy document_signatures_append on public.seersolar_document_signatures for insert to authenticated
 with check(created_by=(select auth.uid()) and seersolar_private.document_role(array['admin','signer'],professional_id));
create policy document_versions_read on public.seersolar_document_versions for select to authenticated using(seersolar_private.document_role(array['admin','reviewer','signer']));
create policy document_versions_append on public.seersolar_document_versions for insert to authenticated with check(
 created_by=(select auth.uid()) and seersolar_private.document_role(array['admin','reviewer','signer'])
 and exists(select 1 from public.seersolar_technical_documents d where d.id=document_id and d.revision=document_revision and d.profile_id=seersolar_document_versions.profile_id and not d.archived)
 and (signature_id is null or (authorized_by=(select auth.uid()) and exists(
 select 1 from public.seersolar_document_signatures s join public.seersolar_technical_documents d on d.id=document_id
 where s.id=signature_id and d.payload->>'professionalId'=s.professional_id::text
 and seersolar_private.document_role(array['admin','signer'],s.professional_id)))));

-- Los registros y objetos de firma son append-only. No se conceden UPDATE ni DELETE.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('seersolar-document-signatures','seersolar-document-signatures',false,2097152,array['image/png']);
create policy document_signature_files_read on storage.objects for select to authenticated using(
 bucket_id='seersolar-document-signatures' and exists(select 1 from public.seersolar_document_signatures s where s.object_path=name
 and seersolar_private.document_role(array['admin','signer'],s.professional_id)));
create policy document_signature_files_insert on storage.objects for insert to authenticated with check(
 bucket_id='seersolar-document-signatures' and exists(select 1 from public.seersolar_document_signatures s where s.object_path=name
 and s.created_by=(select auth.uid()) and seersolar_private.document_role(array['admin','signer'],s.professional_id)));

-- Antes de integrar: validar en Supabase local, RPC CAS para documentos/datos privados atomicos,
-- revision esperada en perfiles y profesionales, bootstrap de miembros identificado,
-- comprobacion de consentimiento/huellas en servidor, bucket versionado de logos y archivos de revision.
-- No usar INSERT de versiones desde el navegador para sustituir la autorizacion transaccional.
-- Esta propuesta no constituye una migracion lista para despliegue.
rollback;

