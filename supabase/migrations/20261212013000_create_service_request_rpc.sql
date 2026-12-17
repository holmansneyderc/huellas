begin;

create or replace function public.create_service_request(
  p_tutor_name text,
  p_document_number text,
  p_phone text,
  p_pet_name text,
  p_pet_species text,
  p_pet_breed text,
  p_pet_sex text,
  p_service_name text,
  p_address text,
  p_sector_name text,
  p_requested_start_at timestamptz,
  p_requested_end_at timestamptz
)
returns table (request_id uuid, request_number bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_normalized_document_number text;
  v_tutor_id uuid;
  v_pet_id uuid;
  v_service_id uuid;
  v_sector_id uuid;
begin
  if not public.is_huellas_coordinator() then
    raise exception using
      errcode = '42501',
      message = 'Only an active coordinator can create service requests';
  end if;

  if nullif(btrim(p_tutor_name), '') is null
    or nullif(btrim(p_document_number), '') is null
    or nullif(btrim(p_phone), '') is null
    or nullif(btrim(p_pet_name), '') is null
    or nullif(btrim(p_address), '') is null
    or nullif(btrim(p_service_name), '') is null
    or nullif(btrim(p_sector_name), '') is null then
    raise exception using
      errcode = '22023',
      message = 'Tutor, document, phone, pet, and address are required';
  end if;

  if p_pet_species is null
    or p_pet_species not in ('dog', 'cat', 'other')
    or p_pet_sex is null
    or p_pet_sex not in ('female', 'male', 'unknown') then
    raise exception using
      errcode = '22023',
      message = 'Invalid pet species or sex';
  end if;

  if p_requested_start_at is null
    or p_requested_end_at is null
    or p_requested_end_at <= p_requested_start_at then
    raise exception using
      errcode = '22023',
      message = 'A valid requested date and time range is required';
  end if;

  v_normalized_document_number := lower(
    regexp_replace(p_document_number, '[^[:alnum:]]', '', 'g')
  );
  if v_normalized_document_number = '' then
    raise exception using
      errcode = '22023',
      message = 'A valid tutor document number is required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_normalized_document_number, 0));

  select private_data.tutor_id
  into v_tutor_id
  from public.tutor_private_data as private_data
  where private_data.normalized_document_number = v_normalized_document_number
  for update;

  if v_tutor_id is null then
    insert into public.tutors (full_name, phone)
    values (btrim(p_tutor_name), btrim(p_phone))
    returning id into v_tutor_id;

    insert into public.tutor_private_data (tutor_id, document_number)
    values (v_tutor_id, btrim(p_document_number));
  else
    update public.tutors
    set full_name = btrim(p_tutor_name),
        phone = btrim(p_phone)
    where id = v_tutor_id;

    update public.tutor_private_data
    set document_number = btrim(p_document_number)
    where tutor_id = v_tutor_id;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      v_tutor_id::text || ':' || lower(btrim(p_pet_name)) || ':' ||
        p_pet_species || ':' || lower(coalesce(btrim(p_pet_breed), '')),
      0
    )
  );

  select pet.id
  into v_pet_id
  from public.pets as pet
  where pet.tutor_id = v_tutor_id
    and lower(pet.name) = lower(btrim(p_pet_name))
    and pet.species = p_pet_species
    and lower(coalesce(pet.breed, '')) = lower(coalesce(btrim(p_pet_breed), ''))
  order by pet.created_at
  limit 1
  for update;

  if v_pet_id is null then
    insert into public.pets (tutor_id, name, species, breed, sex)
    values (
      v_tutor_id,
      btrim(p_pet_name),
      p_pet_species,
      nullif(btrim(p_pet_breed), ''),
      p_pet_sex
    )
    returning id into v_pet_id;
  else
    update public.pets
    set sex = p_pet_sex
    where id = v_pet_id;
  end if;

  select service.id
  into v_service_id
  from public.services as service
  where service.name = btrim(p_service_name)
    and service.active;

  if v_service_id is null then
    raise exception using
      errcode = '22023',
      message = 'The requested service is unavailable';
  end if;

  select sector.id
  into v_sector_id
  from public.sectors as sector
  where sector.name = btrim(p_sector_name)
    and sector.active;

  if v_sector_id is null then
    raise exception using
      errcode = '22023',
      message = 'The requested sector is unavailable';
  end if;

  return query
  insert into public.service_requests (
    tutor_id,
    pet_id,
    service_id,
    address,
    sector_id,
    requested_start_at,
    requested_end_at,
    status,
    created_by
  )
  values (
    v_tutor_id,
    v_pet_id,
    v_service_id,
    btrim(p_address),
    v_sector_id,
    p_requested_start_at,
    p_requested_end_at,
    'por_asignar',
    auth.uid()
  )
  returning id, service_requests.request_number;
end;
$$;

revoke all on function public.create_service_request(
  text, text, text, text, text, text, text, text, text, text, timestamptz, timestamptz
) from public, anon;
grant execute on function public.create_service_request(
  text, text, text, text, text, text, text, text, text, text, timestamptz, timestamptz
) to authenticated;

commit;
