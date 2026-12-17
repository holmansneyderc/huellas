begin;

alter table public.professionals alter column profile_id drop not null,
  add column display_name text, add column contact_email text;
update public.professionals v set display_name=p.display_name, contact_email=u.email
from public.profiles p left join auth.users u on u.id=p.id where v.profile_id=p.id;
alter table public.professionals alter column display_name set not null,
  add constraint professionals_display_name_nonempty check (btrim(display_name)<>'');

-- Existing authenticated-profile provisioning continues to work without copying the name in clients.
create function public.huellas_professional_name() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.display_name is null and new.profile_id is not null then
    select p.display_name into new.display_name from public.profiles p where p.id=new.profile_id;
  end if;
  return new;
end;
$$;
create trigger professionals_fill_name before insert on public.professionals
  for each row execute function public.huellas_professional_name();

alter table public.assignments add column responded_by uuid references public.profiles(id),
  add column response_source text check(response_source in ('professional','coordinator'));

create or replace view public.huellas_agenda with (security_invoker = true) as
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
  p.display_name as profesional, e.name as equipo, r.status as estado,
  coalesce(r.intake_notes, '') as nota, a.id as assignment_id,
  (p.profile_id is not null) as professional_has_account, a.response_source, actor.display_name as response_actor
from public.service_requests r
join public.tutors t on t.id = r.tutor_id
left join public.tutor_private_data d on d.tutor_id = t.id
join public.pets pet on pet.id = r.pet_id
join public.services s on s.id = r.service_id
join public.sectors sector on sector.id = r.sector_id
left join public.assignments a on a.request_id = r.id and a.status <> 'rejected'
left join public.professionals p on p.id = a.professional_id
left join public.profiles actor on actor.id = a.responded_by
left join public.equipment e on e.id = a.equipment_id;


-- Registration and assignment use one eligibility query, including equipment and overlaps.
create function public.huellas_eligible_slots(p_service_id uuid,p_sector_id uuid,p_start timestamptz,p_end timestamptz)
returns table(slot_id uuid, professional_id uuid, professional_name text, title text,
  base_sector text, starts_at timestamptz, ends_at timestamptz, service_name text, equipment_id uuid, equipment_name text)
language sql stable security invoker set search_path='' as $$
  select slot.id, p.id, p.display_name, p.title, coalesce(base.name, ''),
    slot.starts_at, slot.ends_at,
    service.name, eq.id, eq.name
  from public.services service
  join public.professional_services ps on ps.service_id = service.id
  join public.professionals p on p.id = ps.professional_id and p.active
  left join public.profiles profile on profile.id=p.profile_id
  left join public.sectors base on base.id = p.base_sector_id
  join public.availability_slots slot on slot.professional_id = p.id and slot.status = 'available'
    and slot.starts_at >= greatest(p_start, now()) and slot.ends_at <= p_end
    and slot.ends_at - slot.starts_at >= service.duration_minutes * interval '1 minute'
    and (slot.sector_id is null or slot.sector_id = p_sector_id)
  left join lateral (
    select e.id, e.name
    from public.service_equipment_requirements req
    join public.equipment e on e.equipment_type = req.equipment_type and e.status = 'active'
    join public.professional_equipment pe on pe.equipment_id = e.id and pe.professional_id = p.id
      and pe.assigned_from <= slot.starts_at and (pe.assigned_until is null or pe.assigned_until >= slot.ends_at)
    where req.service_id = service.id
      and not exists (select 1 from public.assignments a where a.equipment_id = e.id and a.status <> 'rejected'
        and a.starts_at < slot.ends_at and a.ends_at > slot.starts_at)
    order by e.id limit 1
  ) eq on true
  where public.is_huellas_coordinator() and service.id=p_service_id and service.active
    and (p.profile_id is null or (profile.active and profile.role='professional'))
    and (eq.id is not null or not exists (
      select 1 from public.service_equipment_requirements req where req.service_id = service.id))
  order by p.display_name, slot.starts_at, slot.id;
$$;
revoke all on function public.huellas_eligible_slots(uuid,uuid,timestamptz,timestamptz) from public,anon;
grant execute on function public.huellas_eligible_slots(uuid,uuid,timestamptz,timestamptz) to authenticated;

create or replace function public.huellas_slot_options(p_request_id uuid)
returns table(slot_id uuid, professional_id uuid, professional_name text, title text,
  base_sector text, slot_time text, service_name text, equipment_id uuid, equipment_name text)
language sql stable security invoker set search_path = ''
as $$
  select s.slot_id,s.professional_id,s.professional_name,s.title,s.base_sector,
    to_char(s.starts_at at time zone 'America/Bogota','HH24:MI'),s.service_name,s.equipment_id,s.equipment_name
  from public.service_requests r
  cross join lateral public.huellas_eligible_slots(r.service_id,r.sector_id,r.requested_start_at,r.requested_end_at) s
  where r.id=p_request_id and r.status='por_asignar' order by s.professional_name,s.starts_at,s.slot_id;
$$;
create function public.huellas_available_windows(p_service_name text,p_sector_name text)
returns table("date" text,"window" text) language sql stable security invoker set search_path='' as $$
  select distinct to_char(local_slot.begins,'YYYY-MM-DD'),
    to_char(w.begins,'HH24:MI') || '–' || to_char(w.ends,'HH24:MI')
  from public.services svc cross join public.sectors sector
  cross join lateral public.huellas_eligible_slots(svc.id,sector.id,now(),
    (((now() at time zone 'America/Bogota')::date+31)::timestamp at time zone 'America/Bogota')) s
  cross join lateral (select s.starts_at at time zone 'America/Bogota' as begins,
    s.ends_at at time zone 'America/Bogota' as ends) local_slot
  cross join (values (time '08:00',time '10:00'),(time '10:00',time '12:00'),
    (time '14:00',time '16:00'),(time '16:00',time '18:00')) w(begins,ends)
  where svc.name=p_service_name and svc.active and sector.name=p_sector_name and sector.active
    and local_slot.begins::date=local_slot.ends::date
    and local_slot.begins::time>=w.begins and local_slot.ends::time<=w.ends order by 1,2;
$$;
revoke all on function public.huellas_available_windows(text,text) from public,anon;
grant execute on function public.huellas_available_windows(text,text) to authenticated;

create or replace function public.huellas_management()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_huellas_coordinator() then raise exception using errcode='42501',message='Se requiere coordinación.'; end if;
  return jsonb_build_object(
    'sectors',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'active',s.active) order by s.name)
      from public.sectors s),'[]'::jsonb),
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'active',s.active,'duration',s.duration_minutes,
      'requiresUltrasound',exists(select 1 from public.service_equipment_requirements r where r.service_id=s.id and r.equipment_type='portable_ultrasound')) order by s.name)
      from public.services s),'[]'::jsonb),
    'equipment',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'type',e.equipment_type,'status',e.status,'serial',coalesce(e.serial_number,'')) order by e.name)
      from public.equipment e),'[]'::jsonb),
    'professionals',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.display_name,'email',v.contact_email,'hasAccount',v.profile_id is not null,
      'title',v.title,'sectorId',v.base_sector_id,'active',v.active and (v.profile_id is null or p.active),
      'serviceIds',array(select ps.service_id from public.professional_services ps where ps.professional_id=v.id),
      'equipmentIds',array(select distinct pe.equipment_id from public.professional_equipment pe where pe.professional_id=v.id
        and pe.assigned_from<=now() and (pe.assigned_until is null or pe.assigned_until>now()))) order by v.display_name)
      from public.professionals v left join public.profiles p on p.id=v.profile_id),'[]'::jsonb),
    'invitations',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'name',i.display_name,
      'title',i.title,'sectorId',i.sector_id,'serviceIds',i.service_ids) order by i.created_at) from public.veterinarian_invitations i),'[]'::jsonb),
    'slots',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'professionalId',s.professional_id,
      'sectorId',s.sector_id,'startsAt',s.starts_at,'endsAt',s.ends_at,'status',s.status) order by s.starts_at)
      from public.availability_slots s where s.ends_at>=now() and s.status<>'cancelled'),'[]'::jsonb)
  );
end;
$$;


create or replace function public.huellas_manage(p_action text,p_data jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  entity_id uuid;
  sector_id_in uuid;
  profile_id_in uuid;
  service_ids uuid[];
  equipment_ids uuid[];
  email_in text;
  name_in text;
  title_in text;
  active_in boolean;
  start_in timestamptz;
  end_in timestamptz;
  next_day date;
  fresh_id uuid;
begin
  if not public.is_huellas_coordinator() then raise exception using errcode='42501',message='Se requiere coordinación.'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Datos no válidos.'; end if;
  entity_id := (p_data->>'id')::uuid;
  sector_id_in := (p_data->>'sectorId')::uuid;
  name_in := nullif(btrim(p_data->>'name'),'');
  title_in := nullif(btrim(p_data->>'title'),'');
  active_in := (p_data->>'active')::boolean;
  if p_action in ('create_veterinarian','invite','veterinarian','sector','service','equipment') and name_in is null then
    raise exception 'El nombre es obligatorio.';
  end if;
  if p_action in ('sector','service','veterinarian') and active_in is null then raise exception 'Selecciona el estado.'; end if;
  if p_action in ('create_veterinarian','invite','veterinarian') then
    if p_action <> 'invite' then title_in:=coalesce(title_in,'Veterinario/a'); end if;
    if title_in is null then raise exception 'Indica el título profesional.'; end if;
    if (sector_id_in is not null or p_action='invite') and not exists(select 1 from public.sectors s where s.id=sector_id_in and s.active) then raise exception 'Selecciona un sector activo.'; end if;
    service_ids := public.huellas_service_ids(p_data);
  end if;

  case p_action
    when 'sector' then
      if entity_id is null then
        insert into public.sectors(name,active) values(name_in,active_in);
      else
        update public.sectors set name=name_in,active=active_in where id=entity_id;
        if not found then raise exception 'Sector inexistente.'; end if;
      end if;
    when 'service' then
      if entity_id is null then
        insert into public.services(name,active,duration_minutes) values(name_in,active_in,(p_data->>'duration')::integer) returning id into entity_id;
      else
        update public.services set name=name_in,active=active_in,duration_minutes=(p_data->>'duration')::integer where id=entity_id;
        if not found then raise exception 'Servicio inexistente.'; end if;
      end if;
      if (p_data->>'requiresUltrasound')::boolean then
        insert into public.service_equipment_requirements(service_id,equipment_type) values(entity_id,'portable_ultrasound') on conflict do nothing;
      else
        delete from public.service_equipment_requirements where service_id=entity_id and equipment_type='portable_ultrasound';
      end if;
    when 'equipment' then
      if nullif(btrim(p_data->>'type'),'') is null then raise exception 'Indica el tipo de equipo.'; end if;
      if entity_id is null then
        insert into public.equipment(name,equipment_type,status,serial_number)
          values(name_in,btrim(p_data->>'type'),p_data->>'status',nullif(btrim(p_data->>'serial'),''));
      else
        if exists(select 1 from public.assignments a join public.equipment e on e.id=a.equipment_id
          where a.equipment_id=entity_id and a.status<>'rejected' and a.ends_at>now() and
          ((p_data->>'status')<>'active' or (p_data->>'type')<>e.equipment_type)) then
          raise exception 'El equipo está comprometido en una visita pendiente.';
        end if;
        update public.equipment set name=name_in,equipment_type=btrim(p_data->>'type'),status=p_data->>'status',
          serial_number=nullif(btrim(p_data->>'serial'),'') where id=entity_id;
        if not found then raise exception 'Equipo inexistente.'; end if;
      end if;
    when 'invite' then
      email_in := lower(btrim(p_data->>'email'));
      if email_in is null or length(email_in)>254 or email_in !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
        raise exception 'Introduce un correo válido.';
      end if;
      insert into public.veterinarian_invitations(email,display_name,title,sector_id,service_ids,invited_by)
        values(email_in,name_in,title_in,sector_id_in,service_ids,auth.uid());
      select u.id into profile_id_in from auth.users u where lower(btrim(u.email))=email_in and u.email_confirmed_at is not null;
      if profile_id_in is not null then perform public.huellas_activate_veterinarian(profile_id_in); end if;
    when 'cancel_invitation' then
      delete from public.veterinarian_invitations where id=entity_id;
      if not found then raise exception 'La invitación ya no está pendiente.'; end if;
    when 'create_veterinarian', 'veterinarian' then
      email_in := nullif(lower(btrim(p_data->>'email')),'');
      if email_in is not null and (length(email_in)>254 or email_in !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then
        raise exception 'Introduce un correo válido o deja el campo vacío.';
      end if;
      if p_action='create_veterinarian' then
        active_in := true;
        entity_id := coalesce(entity_id, gen_random_uuid());
        insert into public.professionals(id,display_name,title,contact_email,base_sector_id,active)
          values(entity_id,name_in,title_in,email_in,sector_id_in,true) on conflict(id) do nothing returning id into fresh_id;
        if fresh_id is null then return; end if;
      else
        select v.profile_id into strict profile_id_in from public.professionals v where id=entity_id for update;
      end if;
      select coalesce(array_agg(distinct id::uuid),'{}'::uuid[]) into equipment_ids from jsonb_array_elements_text(p_data->'equipmentIds') x(id);
      if (select count(*) from public.equipment e where e.id=any(equipment_ids) and e.status='active') <> cardinality(equipment_ids) then
        raise exception 'Selecciona equipos activos y válidos.';
      end if;
      if exists(select 1 from public.assignments a join public.service_requests r on r.id=a.request_id
           where a.professional_id=entity_id and a.status<>'rejected' and a.ends_at>now()
             and (not active_in or not(r.service_id=any(service_ids)) or (a.equipment_id is not null and not(a.equipment_id=any(equipment_ids))))) then
        raise exception 'Existen visitas programadas que necesitan este profesional, servicio o equipo.';
      end if;
      update public.profiles set display_name=name_in,active=active_in where id=profile_id_in;
      update public.professionals set title=title_in,display_name=name_in,
        contact_email=case when p_data?'email' then email_in else contact_email end,
        base_sector_id=sector_id_in,active=active_in where id=entity_id;
      delete from public.professional_services where professional_id=entity_id and not(service_id=any(service_ids));
      insert into public.professional_services(professional_id,service_id) select entity_id,unnest(service_ids) on conflict do nothing;
      update public.professional_equipment set assigned_until=greatest(clock_timestamp(), assigned_from + interval '1 microsecond')
        where professional_id=entity_id and not(equipment_id=any(equipment_ids)) and assigned_from<=now() and (assigned_until is null or assigned_until>now());
      insert into public.professional_equipment(professional_id,equipment_id)
        select entity_id,id from unnest(equipment_ids) ids(id) where not exists(
          select 1 from public.professional_equipment pe where pe.professional_id=entity_id and pe.equipment_id=ids.id
            and pe.assigned_from<=now() and (pe.assigned_until is null or pe.assigned_until>now()));
      if p_action='create_veterinarian' then
        next_day := (now() at time zone 'America/Bogota')::date + 1;
        insert into public.availability_slots(professional_id,sector_id,starts_at,ends_at)
          select entity_id,sector_id_in,(next_day+start_time) at time zone 'America/Bogota',
            ((next_day+start_time+interval '2 hours') at time zone 'America/Bogota')
          from unnest(array[time '08:00',time '10:00',time '14:00',time '16:00']) start_time;
      end if;
    when 'create_slot','update_slot' then
      start_in := (p_data->>'startsAt')::timestamptz;
      end_in := (p_data->>'endsAt')::timestamptz;
      if start_in is null or end_in is null or start_in<now() or end_in<=start_in then raise exception 'El cupo debe tener un inicio futuro y un fin posterior.'; end if;
      if sector_id_in is not null and not exists(select 1 from public.sectors s where s.id=sector_id_in and s.active) then raise exception 'Sector inactivo.'; end if;
      if not exists(select 1 from public.professionals v left join public.profiles p on p.id=v.profile_id
        where v.id=(p_data->>'professionalId')::uuid and v.active and (v.profile_id is null or (p.active and p.role='professional'))) then raise exception 'Profesional inactivo.'; end if;
      if p_action='create_slot' then
        insert into public.availability_slots(professional_id,sector_id,starts_at,ends_at)
          values((p_data->>'professionalId')::uuid,sector_id_in,start_in,end_in);
      else
        update public.availability_slots set professional_id=(p_data->>'professionalId')::uuid,
          sector_id=sector_id_in,starts_at=start_in,ends_at=end_in where id=entity_id and status='available';
        if not found then raise exception 'Solo puedes editar un cupo libre.'; end if;
      end if;
    when 'cancel_slot' then
      update public.availability_slots set status='cancelled' where id=entity_id and status='available';
      if not found then raise exception 'El cupo ya no se puede cancelar.'; end if;
    else raise exception 'Operación de gestión desconocida.';
  end case;
end;
$$;


create or replace function public.validate_assignment_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.request_id is distinct from old.request_id
    or new.professional_id is distinct from old.professional_id
    or new.slot_id is distinct from old.slot_id
    or new.equipment_id is distinct from old.equipment_id
    or new.starts_at is distinct from old.starts_at
    or new.ends_at is distinct from old.ends_at then
    raise exception 'Assignment identity and slot details are immutable';
  end if;

  if new.responded_by is distinct from old.responded_by or new.response_source is distinct from old.response_source then
    raise exception 'Los datos de autoría se registran automáticamente.';
  end if;
  if new.status is not distinct from old.status then
    if new.response_note is distinct from old.response_note
      and not public.is_huellas_own_professional(old.professional_id) then
      raise exception 'Only the assigned professional can edit the response note';
    end if;
    return new;
  end if;

  if old.status = 'pending_acceptance'
    and new.status in ('accepted', 'rejected')
    and (public.is_huellas_own_professional(old.professional_id) or
      (public.is_huellas_coordinator() and exists(select 1 from public.professionals v
        where v.id=old.professional_id and v.active and v.profile_id is null))) then
    new.responded_at := clock_timestamp();
    new.responded_by := auth.uid();
    new.response_source := case when public.is_huellas_coordinator() then 'coordinator' else 'professional' end;
  elsif old.status = 'accepted'
    and new.status = 'confirmed'
    and public.is_huellas_coordinator() then
    null;
  else
    raise exception 'Invalid assignment status transition';
  end if;

  new.updated_at := now();
  return new;
end;
$$;


create or replace function public.respond_to_assignment(p_assignment_id uuid,p_accept boolean,p_response_note text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_accept is null then raise exception 'Indica la respuesta.'; end if;
  update public.assignments a set status=case when p_accept then 'accepted' else 'rejected' end,
    response_note=nullif(btrim(p_response_note),'')
  from public.professionals v where a.id=p_assignment_id and a.status='pending_acceptance'
    and v.id=a.professional_id and v.active and (public.is_huellas_own_professional(v.id)
      or (public.is_huellas_coordinator() and v.profile_id is null));
  if not found then raise exception 'No se encontró una asignación pendiente que esta cuenta pueda responder.'; end if;
end;
$$;
-- The reservation keeps its selected interval even for direct table updates.
create function public.huellas_guard_reserved_slot()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.status='reserved' and (
    new.professional_id is distinct from old.professional_id or new.sector_id is distinct from old.sector_id
    or new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at
    or (new.status<>'reserved' and (new.status<>'available' or exists (
      select 1 from public.assignments a where a.slot_id=old.id and a.status<>'rejected'
    )))
  ) then raise exception 'No se puede modificar un cupo reservado.'; end if;
  return new;
end;
$$;
create trigger availability_slots_protect_reservation before update on public.availability_slots
  for each row execute function public.huellas_guard_reserved_slot();

-- Serialize slot edits with the eligibility check and the resulting assignment.
create or replace function public.huellas_reserve_slot(p_request_id uuid,p_slot_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare
  candidate record;
begin
  if not public.is_huellas_coordinator() then raise exception using errcode='42501',message='Se requiere coordinación.'; end if;
  perform 1 from public.availability_slots where id=p_slot_id for update;
  select o.* into candidate from public.huellas_slot_options(p_request_id) o where o.slot_id=p_slot_id;
  if not found then raise exception 'El cupo ya no está disponible para esta solicitud.'; end if;
  insert into public.assignments(request_id,slot_id,professional_id,equipment_id)
    values(p_request_id,p_slot_id,candidate.professional_id,candidate.equipment_id);
end;
$$;
commit;
