begin;

-- Keep the existing row policies in force, including private tutor documents.
create view public.huellas_agenda with (security_invoker = true) as
select r.id as request_id, r.request_number,
  (r.requested_start_at at time zone 'America/Bogota')::date as visit_date,
  t.full_name as tutor, coalesce(d.document_number, '') as cedula, t.phone as telefono,
  pet.name as mascota, concat_ws(' · ', case pet.species
    when 'dog' then case when pet.sex = 'female' then 'Perra' else 'Perro' end
    when 'cat' then case when pet.sex = 'female' then 'Gata' else 'Gato' end
    else 'Otra especie' end, pet.breed) as especie,
  s.name as servicio, exists(select 1 from public.service_equipment_requirements req
    where req.service_id = r.service_id and req.equipment_type = 'portable_ultrasound') as requiere_ecografo,
  r.address as domicilio, sector.name as sector,
  to_char(r.requested_start_at at time zone 'America/Bogota','HH24:MI') || '–' ||
    to_char(r.requested_end_at at time zone 'America/Bogota','HH24:MI') as franja,
  to_char(a.starts_at at time zone 'America/Bogota','HH24:MI') as hora_cupo,
  pr.display_name as profesional, e.name as equipo, r.status as estado,
  coalesce(r.intake_notes, '') as nota, a.id as assignment_id
from public.service_requests r
join public.tutors t on t.id = r.tutor_id
left join public.tutor_private_data d on d.tutor_id = t.id
join public.pets pet on pet.id = r.pet_id
join public.services s on s.id = r.service_id
join public.sectors sector on sector.id = r.sector_id
left join public.assignments a on a.request_id = r.id and a.status <> 'rejected'
left join public.professionals p on p.id = a.professional_id
left join public.profiles pr on pr.id = p.profile_id
left join public.equipment e on e.id = a.equipment_id;

revoke all on public.huellas_agenda from public, anon, authenticated;
grant select on public.huellas_agenda to authenticated;

create function public.huellas_slot_options(p_request_id uuid)
returns table(slot_id uuid, professional_id uuid, professional_name text, title text,
  base_sector text, slot_time text, service_name text, equipment_id uuid, equipment_name text)
language sql stable security invoker set search_path = ''
as $$
  select slot.id, p.id, profile.display_name, p.title, coalesce(base.name, ''),
    to_char(slot.starts_at at time zone 'America/Bogota','HH24:MI'),
    service.name, eq.id, eq.name
  from public.service_requests r
  join public.services service on service.id = r.service_id and service.active
  join public.professional_services ps on ps.service_id = r.service_id
  join public.professionals p on p.id = ps.professional_id and p.active
  join public.profiles profile on profile.id = p.profile_id and profile.active and profile.role = 'professional'
  left join public.sectors base on base.id = p.base_sector_id
  join public.availability_slots slot on slot.professional_id = p.id and slot.status = 'available'
    and slot.starts_at >= greatest(r.requested_start_at, now()) and slot.ends_at <= r.requested_end_at
    and slot.ends_at - slot.starts_at >= service.duration_minutes * interval '1 minute'
    and (slot.sector_id is null or slot.sector_id = r.sector_id)
  left join lateral (
    select e.id, e.name
    from public.service_equipment_requirements req
    join public.equipment e on e.equipment_type = req.equipment_type and e.status = 'active'
    join public.professional_equipment pe on pe.equipment_id = e.id and pe.professional_id = p.id
      and pe.assigned_from <= slot.starts_at and (pe.assigned_until is null or pe.assigned_until >= slot.ends_at)
    where req.service_id = r.service_id
      and not exists (select 1 from public.assignments a where a.equipment_id = e.id and a.status <> 'rejected'
        and a.starts_at < slot.ends_at and a.ends_at > slot.starts_at)
    order by e.id limit 1
  ) eq on true
  where public.is_huellas_coordinator() and r.id = p_request_id and r.status = 'por_asignar'
    and (eq.id is not null or not exists (
      select 1 from public.service_equipment_requirements req where req.service_id = r.service_id))
  order by profile.display_name, slot.starts_at, slot.id;
$$;

-- The same browser submission can safely be retried after a lost HTTP response.
alter table public.service_requests add column submission_id uuid;
create unique index service_requests_submission_idx on public.service_requests(created_by, submission_id)
  where submission_id is not null;

create function public.create_service_request(
  p_tutor_name text, p_document_number text, p_phone text, p_pet_name text,
  p_pet_species text, p_pet_breed text, p_pet_sex text, p_service_name text,
  p_address text, p_sector_name text, p_requested_start_at timestamptz,
  p_requested_end_at timestamptz, p_submission_id uuid
)
returns table(request_id uuid, request_number bigint)
language plpgsql security invoker set search_path = ''
as $$
declare
  saved record;
begin
  if not public.is_huellas_coordinator() then
    raise exception using errcode = '42501', message = 'Se requiere un perfil de coordinación activo.';
  end if;
  if p_submission_id is null then raise exception 'Falta el identificador de envío.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_submission_id::text, 0));
  select r.id as request_id, r.request_number into saved from public.service_requests r
  where r.created_by = auth.uid() and r.submission_id = p_submission_id;
  if not found then
    select result.* into strict saved from public.create_service_request(
      p_tutor_name, p_document_number, p_phone, p_pet_name, p_pet_species, p_pet_breed,
      p_pet_sex, p_service_name, p_address, p_sector_name, p_requested_start_at, p_requested_end_at
    ) result;
    update public.service_requests r set submission_id = p_submission_id where r.id = saved.request_id;
  end if;
  return query select saved.request_id, saved.request_number;
end;
$$;
revoke all on function public.create_service_request(text,text,text,text,text,text,text,text,text,text,timestamptz,timestamptz,uuid) from public, anon;
grant execute on function public.create_service_request(text,text,text,text,text,text,text,text,text,text,timestamptz,timestamptz,uuid) to authenticated;

-- Reserve and recheck eligibility on the server in the same transaction.
create function public.huellas_reserve_slot(p_request_id uuid, p_slot_id uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  candidate record;
begin
  select o.* into candidate from public.huellas_slot_options(p_request_id) o where o.slot_id = p_slot_id;
  if not found then
    raise exception 'El cupo ya no está disponible para esta solicitud.';
  end if;
  insert into public.assignments(request_id, slot_id, professional_id, equipment_id)
  values(p_request_id, p_slot_id, candidate.professional_id, candidate.equipment_id);
end;
$$;

-- An assignment's initial insertion must also reserve its slot and update the inbox.
create or replace function public.sync_assignment_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.availability_slots set status = 'reserved' where id = new.slot_id;
    update public.service_requests set status = 'pendiente_aceptacion' where id = new.request_id;
  elsif new.status is distinct from old.status then
    if new.status = 'rejected' then
      update public.availability_slots set status = 'available' where id = new.slot_id;
      update public.service_requests set status = 'por_asignar' where id = new.request_id;
    elsif new.status = 'accepted' then
      update public.service_requests set status = 'aceptada_profesional' where id = new.request_id;
    elsif new.status = 'confirmed' then
      update public.service_requests set status = 'confirmada' where id = new.request_id;
    end if;
  end if;
  return new;
end;
$$;

-- Reconcile assignments created before the INSERT transition was implemented.
update public.availability_slots slot set status = 'reserved'
from public.assignments a where a.slot_id = slot.id and slot.status = 'available' and a.status <> 'rejected';
update public.service_requests r set status = 'pendiente_aceptacion'
from public.assignments a where a.request_id = r.id and a.status = 'pending_acceptance' and r.status = 'por_asignar';

revoke all on function public.huellas_slot_options(uuid), public.huellas_reserve_slot(uuid,uuid) from public, anon;
grant execute on function public.huellas_slot_options(uuid), public.huellas_reserve_slot(uuid,uuid) to authenticated;
commit;
