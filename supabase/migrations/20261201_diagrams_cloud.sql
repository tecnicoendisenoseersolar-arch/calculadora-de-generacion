-- Diagramas: shared drafts, explicitly authorized staff, immutable document resources.
-- Additive migration. No changes to generation/battery tables or existing data.
create schema if not exists seersolar_private;
revoke all on schema seersolar_private from public;
grant usage on schema seersolar_private to authenticated;
create table public.seersolar_diagram_members (
 user_id uuid primary key references auth.users(id),
 name text not null, role text not null check(role in ('admin','reviewer','signer')),
 professional_id uuid, active boolean not null default true
);
alter table public.seersolar_diagram_members enable row level security;
revoke all on public.seersolar_diagram_members from anon,authenticated;
grant select on public.seersolar_diagram_members to authenticated;
create policy diagram_member_self on public.seersolar_diagram_members for select to authenticated using(user_id=(select auth.uid()));
create function seersolar_private.diagram_authorized(roles text[],person uuid default null)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','true')='false'
 and exists(select 1 from public.seersolar_diagram_members m where m.user_id=auth.uid() and m.active and m.role=any(roles)
 and (person is null or m.role='admin' or m.professional_id=person));
$$;
revoke all on function seersolar_private.diagram_authorized(text[],uuid) from public;
grant execute on function seersolar_private.diagram_authorized(text[],uuid) to authenticated;
create table public.seersolar_diagram_records (
 id uuid primary key, kind text not null check(kind in ('profile','professional','document','private','asset','snapshot')),
 revision integer not null check(revision>0), payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=6000000),
 created_by uuid references auth.users(id), updated_at timestamptz not null default now()
);
-- Separate primary keys for private rows: the document ID lives in payload.documentId.
create unique index diagram_private_parent on public.seersolar_diagram_records((payload->>'documentId')) where kind='private';
create index diagram_kind_updated on public.seersolar_diagram_records(kind,updated_at desc);
create unique index diagram_profile_version on public.seersolar_diagram_records(revision) where kind='profile';
alter table public.seersolar_diagram_records enable row level security;
revoke all on public.seersolar_diagram_records from anon,authenticated;
grant select on public.seersolar_diagram_records to authenticated;
create policy diagram_records_read on public.seersolar_diagram_records for select to authenticated using(
 kind in ('profile','professional','document') or
 kind='private' and seersolar_private.diagram_authorized(array['admin','reviewer','signer']) or
 kind='snapshot' and seersolar_private.diagram_authorized(array['admin','reviewer','signer']) or
 kind='asset' and (payload->>'kind'='logo' or seersolar_private.diagram_authorized(array['admin','signer'],(payload->>'professionalId')::uuid))
);
create function seersolar_private.diagram_write(p_kind text,p_id uuid,p_expected integer,p_payload jsonb,p_details jsonb default null,p_consent boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare old public.seersolar_diagram_records; next_payload jsonb; version_n integer; profile_n uuid; person uuid; signature uuid; doc public.seersolar_diagram_records; bytes bytea; meta jsonb;
begin
 if auth.uid() is null then raise exception 'Acceso requerido' using errcode='42501'; end if;
 if p_kind not in ('profile','professional','document','asset','snapshot') or p_expected is null or p_expected<0 or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>5900000 then raise exception 'Registro inválido';end if;
 -- Global locks only for small append-only resource version sequences, per-document locks otherwise.
 perform pg_advisory_xact_lock(hashtextextended('seersolar.diagram.'||case when p_kind in ('profile','asset') then p_kind else p_id::text end,0));
 select * into old from public.seersolar_diagram_records where id=p_id;
 if old.id is not null and old.kind<>p_kind then raise exception 'Tipo de registro inmutable';end if;
 if p_kind='profile' then
  if not seersolar_private.diagram_authorized(array['admin']) then raise exception 'Solo administración' using errcode='42501';end if;
  select coalesce(max(revision),0) into version_n from public.seersolar_diagram_records where kind='profile';
  if p_expected<>version_n or old.id is not null then raise exception 'La configuración cambió; recarga' using errcode='40001';end if;
  next_payload=p_payload||jsonb_build_object('id',p_id,'version',version_n+1,'createdAt',now());
 elsif p_kind='professional' then
  if not seersolar_private.diagram_authorized(array['admin']) then raise exception 'Solo administración' using errcode='42501';end if;
  if coalesce(old.revision,0)<>p_expected then raise exception 'El profesional cambió; recarga' using errcode='40001';end if;
  next_payload=p_payload||jsonb_build_object('id',p_id);
 elsif p_kind='document' then
  if coalesce(old.revision,0)<>p_expected then raise exception 'Otro equipo modificó este documento; recarga' using errcode='40001';end if;
  if octet_length(p_payload::text)>131072 or p_payload-array['id','revision','profileId','kind','title','description','lat','lon','distributor','existingEdenorte','date','professionalId','drafterId','source','notes','updatedAt','electrical']<>'{}'::jsonb then raise exception 'Campos del documento inválidos';end if;
  if coalesce(p_payload->>'kind','') not in ('red','zero','location') then raise exception 'Tipo documental inválido';end if;
  profile_n=(p_payload->>'profileId')::uuid;
  if not exists(select 1 from public.seersolar_diagram_records where id=profile_n and kind='profile') then raise exception 'Configuración no encontrada';end if;
  foreach person in array array[(p_payload->>'professionalId')::uuid,(p_payload->>'drafterId')::uuid] loop
   if person is not null and not exists(select 1 from public.seersolar_diagram_records where id=person and kind='professional' and payload->>'active'='true') then raise exception 'Profesional inactivo';end if;
  end loop;
  if p_details is not null and (jsonb_typeof(p_details)<>'object' or octet_length(p_details::text)>32768) then raise exception 'Datos reservados inválidos';end if;
  if p_details is not null and not seersolar_private.diagram_authorized(array['admin','reviewer','signer']) then raise exception 'Datos reservados' using errcode='42501';end if;
  next_payload=p_payload||jsonb_build_object('id',p_id,'revision',p_expected+1,'updatedAt',now());
 elsif p_kind='asset' then
  if old.id is not null then raise exception 'Recurso inmutable';end if;
  person=(p_payload->>'professionalId')::uuid;
  if p_payload->>'kind'='logo' then
   if person is not null or not seersolar_private.diagram_authorized(array['admin']) then raise exception 'Solo administración' using errcode='42501';end if;
  elsif p_payload->>'kind'='signature' then
   if person is null or not seersolar_private.diagram_authorized(array['admin','signer'],person) or not exists(select 1 from public.seersolar_diagram_records where id=person and kind='professional' and payload->>'active'='true') then raise exception 'Firma no autorizada' using errcode='42501';end if;
  else raise exception 'Recurso inválido';end if;
  bytes=decode(p_payload->>'data','base64');
  if length(bytes)<33 or length(bytes)>2097152 or encode(substring(bytes from 1 for 8),'hex')<>'89504e470d0a1a0a' then raise exception 'PNG inválido';end if;
  select coalesce(max(revision),0)+1 into version_n from public.seersolar_diagram_records where kind='asset' and payload->>'kind'=p_payload->>'kind' and payload->>'professionalId' is not distinct from p_payload->>'professionalId';
  next_payload=p_payload||jsonb_build_object('id',p_id,'version',version_n,'sha256',encode(sha256(bytes),'hex'),'createdAt',now());
 elsif p_kind='snapshot' then
  if old.id is not null or not seersolar_private.diagram_authorized(array['admin','reviewer','signer']) then raise exception 'Versión no autorizada' using errcode='42501';end if;
  meta=p_payload->'metadata';
  perform pg_advisory_xact_lock(hashtextextended('seersolar.diagram.'||(meta->>'documentId'),0));
  select * into doc from public.seersolar_diagram_records where id=(meta->>'documentId')::uuid and kind='document';
  if doc.id is null or doc.revision<>(meta->>'revision')::integer or doc.payload is distinct from (p_payload->>'data')::jsonb->'document' then raise exception 'La revisión cambió; recarga' using errcode='40001';end if;
  if doc.payload->>'profileId' is distinct from meta->>'profileId' then raise exception 'Configuración distinta';end if;
  signature=(meta->>'signatureId')::uuid;
  if signature is not null then
   person=(doc.payload->>'professionalId')::uuid;
   if not p_consent or not seersolar_private.diagram_authorized(array['admin','signer'],person) or not exists(select 1 from public.seersolar_diagram_records where id=signature and kind='asset' and payload->>'kind'='signature' and payload->>'professionalId'=person::text) then raise exception 'Firma requiere consentimiento y autorización' using errcode='42501';end if;
  end if;
  meta=meta||jsonb_build_object('id',p_id,'authorizedBy',case when signature is not null then auth.uid() else null end,'createdAt',now(),'sha256',encode(sha256(convert_to(p_payload->>'data','UTF8')),'hex'));
  next_payload=p_payload||jsonb_build_object('metadata',meta);
 end if;
 insert into public.seersolar_diagram_records(id,kind,revision,payload,created_by) values(p_id,p_kind,case when p_kind in ('profile','asset') then (next_payload->>'version')::integer else p_expected+1 end,next_payload,auth.uid())
 on conflict(id) do update set revision=excluded.revision,payload=excluded.payload,updated_at=now();
 if p_kind='document' and p_details is not null then
  insert into public.seersolar_diagram_records(id,kind,revision,payload,created_by) values(gen_random_uuid(),'private',1,jsonb_build_object('documentId',p_id,'details',p_details),auth.uid())
  on conflict((payload->>'documentId')) where kind='private' do update set payload=excluded.payload,revision=seersolar_diagram_records.revision+1,updated_at=now();
 end if;
 return next_payload;
end; $$;
revoke all on function seersolar_private.diagram_write(text,uuid,integer,jsonb,jsonb,boolean) from public;
grant execute on function seersolar_private.diagram_write(text,uuid,integer,jsonb,jsonb,boolean) to authenticated;
create function public.seersolar_diagram_write(p_kind text,p_id uuid,p_expected integer,p_payload jsonb,p_details jsonb default null,p_consent boolean default false)
returns jsonb language sql security invoker set search_path='' as $$select seersolar_private.diagram_write(p_kind,p_id,p_expected,p_payload,p_details,p_consent);$$;
revoke all on function public.seersolar_diagram_write(text,uuid,integer,jsonb,jsonb,boolean) from public,anon;
grant execute on function public.seersolar_diagram_write(text,uuid,integer,jsonb,jsonb,boolean) to authenticated;

-- Bootstrap corporate settings without importing local test accounts, signatures or client records.
with seed as (select gen_random_uuid() id) insert into public.seersolar_diagram_records(id,kind,revision,payload) select id,'profile',1,'{"engineering":{"ruleSet":"CEN-RD-2025","preferredVoltageV":null,"ambientC":30,"terminalC":60,"insulation":"THWN-2","currentCarrying":3,"currentBasis":"maximum","minimumColdCellC":null,"maximumHotCellC":null},"id":"","version":0,"company":"SEER solar","tagline":"SERVICIOS DE ELECTRICIDAD\nY ENERGÍA RENOVABLE","paper":"letter","orientation":"landscape","font":"technical","frameColor":"#051D97","redColor":"#D22D31","zeroColor":"#051D97","existingColor":"#F7C738","lineWidth":0.18,"dateFormat":"short","defaultProfessionalId":null,"logoId":null,"createdAt":""}'::jsonb||jsonb_build_object('id',id,'version',1,'createdAt',now()) from seed;
insert into public.seersolar_diagram_members(user_id,name,role) select id,'Responsable SEERSOLAR','admin' from auth.users where email='tecnicoendisenoseersolar@gmail.com' and is_anonymous=false;
