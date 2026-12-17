begin;

create table public.veterinarian_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email))),
  display_name text not null check (btrim(display_name) <> ''),
  title text not null check (btrim(title) <> ''),
  sector_id uuid not null references public.sectors(id),
  service_ids uuid[] not null check (cardinality(service_ids) > 0),
  invited_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.veterinarian_invitations enable row level security;
revoke all on public.veterinarian_invitations from public, anon, authenticated;

-- Only the verified email recorded by Auth may identify the owner of an invitation.
-- Internal helper: neither anonymous nor authenticated API callers can invoke it directly.
create function public.huellas_activate_veterinarian(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  verified_email text;
  invite public.veterinarian_invitations%rowtype;
  prof_id uuid;
begin
  select lower(btrim(u.email)) into verified_email from auth.users u
  where u.id = p_user_id and u.email_confirmed_at is not null;
  if verified_email is null then return false; end if;
  select * into invite from public.veterinarian_invitations i
  where i.email = verified_email for update;
  if not found then return false; end if;
  if exists(select 1 from public.profiles p where p.id = p_user_id and (p.role <> 'professional' or not p.active))
    or exists(select 1 from public.professionals p where p.profile_id = p_user_id) then
    raise exception 'Esta cuenta ya tiene un perfil. Usa la edición del profesional.';
  end if;
  insert into public.profiles(id,display_name,role,active) values(p_user_id,invite.display_name,'professional',true)
    on conflict(id) do update set display_name = excluded.display_name;
  insert into public.professionals(profile_id,title,base_sector_id,active)
    values(p_user_id,invite.title,invite.sector_id,true) returning id into prof_id;
  insert into public.professional_services(professional_id,service_id) select prof_id, unnest(invite.service_ids);
  delete from public.veterinarian_invitations where id=invite.id;
  return true;
end;
$$;
revoke all on function public.huellas_activate_veterinarian(uuid) from public,anon,authenticated;

create function public.huellas_claim_invitation()
returns boolean language sql security definer set search_path = ''
as $$ select public.huellas_activate_veterinarian(auth.uid()) $$;

create function public.huellas_intake_catalog()
returns jsonb language sql stable security invoker set search_path = ''
as $$
 select jsonb_build_object(
  'sectors',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'active',s.active) order by s.name)
    from public.sectors s where s.active and public.is_huellas_coordinator()),'[]'::jsonb),
  'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'active',s.active,
    'duration',s.duration_minutes,'requiresUltrasound',exists(select 1 from public.service_equipment_requirements r
      where r.service_id=s.id and r.equipment_type='portable_ultrasound')) order by s.name)
    from public.services s where s.active and public.is_huellas_coordinator()),'[]'::jsonb))
$$;

create function public.huellas_management()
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
    'professionals',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',p.display_name,'email',u.email,
      'title',v.title,'sectorId',v.base_sector_id,'active',v.active and p.active,
      'serviceIds',array(select ps.service_id from public.professional_services ps where ps.professional_id=v.id),
      'equipmentIds',array(select distinct pe.equipment_id from public.professional_equipment pe where pe.professional_id=v.id
        and pe.assigned_from<=now() and (pe.assigned_until is null or pe.assigned_until>now()))) order by p.display_name)
      from public.professionals v join public.profiles p on p.id=v.profile_id join auth.users u on u.id=p.id),'[]'::jsonb),
    'invitations',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'name',i.display_name,
      'title',i.title,'sectorId',i.sector_id,'serviceIds',i.service_ids) order by i.created_at) from public.veterinarian_invitations i),'[]'::jsonb),
    'slots',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'professionalId',s.professional_id,
      'sectorId',s.sector_id,'startsAt',s.starts_at,'endsAt',s.ends_at,'status',s.status) order by s.starts_at)
      from public.availability_slots s where s.ends_at>=now() and s.status<>'cancelled'),'[]'::jsonb)
  );
end;
$$;

-- Active service IDs must refer to real services and each invitation or professional must have at least one.
create function public.huellas_service_ids(p_data jsonb)
returns uuid[] language plpgsql stable security invoker set search_path = ''
as $$
declare
  ids uuid[];
begin
  select array_agg(distinct id::uuid) into ids from jsonb_array_elements_text(p_data->'serviceIds') x(id);
  if coalesce(cardinality(ids),0)=0 or (select count(*) from public.services s where s.id=any(ids) and s.active)<>cardinality(ids) then
    raise exception 'Selecciona al menos un servicio activo y válido.';
  end if;
  return ids;
end;
$$;
revoke all on function public.huellas_service_ids(jsonb) from public,anon,authenticated;

create function public.huellas_manage(p_action text,p_data jsonb)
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
begin
  if not public.is_huellas_coordinator() then raise exception using errcode='42501',message='Se requiere coordinación.'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Datos no válidos.'; end if;
  entity_id := (p_data->>'id')::uuid;
  sector_id_in := (p_data->>'sectorId')::uuid;
  name_in := nullif(btrim(p_data->>'name'),'');
  title_in := nullif(btrim(p_data->>'title'),'');
  active_in := (p_data->>'active')::boolean;
  if p_action in ('invite','veterinarian','sector','service','equipment') and name_in is null then
    raise exception 'El nombre es obligatorio.';
  end if;
  if p_action in ('sector','service','veterinarian') and active_in is null then raise exception 'Selecciona el estado.'; end if;
  if p_action in ('invite','veterinarian') then
    if title_in is null then raise exception 'Indica el título profesional.'; end if;
    if not exists(select 1 from public.sectors s where s.id=sector_id_in and s.active) then raise exception 'Selecciona un sector activo.'; end if;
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
    when 'veterinarian' then
      select v.profile_id into strict profile_id_in from public.professionals v where id=entity_id for update;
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
      update public.professionals set title=title_in,base_sector_id=sector_id_in,active=active_in where id=entity_id;
      delete from public.professional_services where professional_id=entity_id and not(service_id=any(service_ids));
      insert into public.professional_services(professional_id,service_id) select entity_id,unnest(service_ids) on conflict do nothing;
      update public.professional_equipment set assigned_until=greatest(clock_timestamp(), assigned_from + interval '1 microsecond')
        where professional_id=entity_id and not(equipment_id=any(equipment_ids)) and assigned_from<=now() and (assigned_until is null or assigned_until>now());
      insert into public.professional_equipment(professional_id,equipment_id)
        select entity_id,id from unnest(equipment_ids) ids(id) where not exists(
          select 1 from public.professional_equipment pe where pe.professional_id=entity_id and pe.equipment_id=ids.id
            and pe.assigned_from<=now() and (pe.assigned_until is null or pe.assigned_until>now()));
    when 'create_slot' then
      start_in := (p_data->>'startsAt')::timestamptz;
      end_in := (p_data->>'endsAt')::timestamptz;
      if start_in is null or end_in is null or start_in<now() or end_in<=start_in then raise exception 'El cupo debe tener un inicio futuro y un fin posterior.'; end if;
      if sector_id_in is not null and not exists(select 1 from public.sectors s where s.id=sector_id_in and s.active) then raise exception 'Sector inactivo.'; end if;
      if not exists(select 1 from public.professionals v join public.profiles p on p.id=v.profile_id
        where v.id=(p_data->>'professionalId')::uuid and v.active and p.active and p.role='professional') then raise exception 'Profesional inactivo.'; end if;
      insert into public.availability_slots(professional_id,sector_id,starts_at,ends_at)
        values((p_data->>'professionalId')::uuid,sector_id_in,start_in,end_in);
    when 'cancel_slot' then
      update public.availability_slots set status='cancelled' where id=entity_id and status in ('available','blocked');
      if not found then raise exception 'El cupo ya no se puede cancelar.'; end if;
    else raise exception 'Operación de gestión desconocida.';
  end case;
end;
$$;

revoke all on function public.huellas_claim_invitation(), public.huellas_management(), public.huellas_manage(text,jsonb),
  public.huellas_intake_catalog() from public,anon;
grant execute on function public.huellas_claim_invitation(), public.huellas_management(), public.huellas_manage(text,jsonb),
  public.huellas_intake_catalog() to authenticated;
commit;
