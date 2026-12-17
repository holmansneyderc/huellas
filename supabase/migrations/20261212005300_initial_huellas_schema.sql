begin;

create extension if not exists btree_gist with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  phone text,
  role text not null check (role in ('coordinator', 'professional', 'admin')),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tutors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (btrim(full_name) <> ''),
  phone text not null check (btrim(phone) <> ''),
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tutor_private_data (
  tutor_id uuid primary key references public.tutors (id) on delete cascade,
  document_type text not null default 'cedula',
  document_number text not null check (btrim(document_number) <> ''),
  normalized_document_number text generated always as (
    lower(regexp_replace(document_number, '[^[:alnum:]]', '', 'g'))
  ) stored,
  created_at timestamptz not null default now(),
  constraint tutor_private_data_normalized_document_unique
    unique (normalized_document_number)
);

create table public.sectors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutors (id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  species text not null check (species in ('dog', 'cat', 'other')),
  breed text,
  sex text check (sex in ('female', 'male', 'unknown')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tutor_id)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.service_equipment_requirements (
  service_id uuid not null references public.services (id) on delete cascade,
  equipment_type text not null check (btrim(equipment_type) <> ''),
  primary key (service_id, equipment_type)
);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete restrict,
  title text not null,
  base_sector_id uuid references public.sectors (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.professional_services (
  professional_id uuid not null references public.professionals (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (professional_id, service_id)
);

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  equipment_type text not null check (btrim(equipment_type) <> ''),
  serial_number text unique,
  status text not null default 'active'
    check (status in ('active', 'maintenance', 'retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.professional_equipment (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete restrict,
  equipment_id uuid not null references public.equipment (id) on delete restrict,
  assigned_from timestamptz not null default now(),
  assigned_until timestamptz,
  check (assigned_until is null or assigned_until > assigned_from)
);

create index professional_equipment_professional_idx
  on public.professional_equipment (professional_id, assigned_from, assigned_until);

create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete restrict,
  sector_id uuid references public.sectors (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'available'
    check (status in ('available', 'reserved', 'blocked', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelled')
);

create index availability_slots_search_idx
  on public.availability_slots (professional_id, starts_at)
  where status = 'available';

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  request_number bigint generated always as identity unique,
  tutor_id uuid not null references public.tutors (id) on delete restrict,
  pet_id uuid not null,
  service_id uuid not null references public.services (id) on delete restrict,
  address text not null check (btrim(address) <> ''),
  sector_id uuid not null references public.sectors (id) on delete restrict,
  requested_start_at timestamptz not null,
  requested_end_at timestamptz not null,
  intake_notes text,
  status text not null default 'por_asignar'
    check (status in (
      'por_asignar',
      'pendiente_aceptacion',
      'aceptada_profesional',
      'confirmada'
    )),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requested_end_at > requested_start_at),
  foreign key (pet_id, tutor_id) references public.pets (id, tutor_id) on delete restrict
);

create index service_requests_status_start_idx
  on public.service_requests (status, requested_start_at desc);
create index service_requests_tutor_idx
  on public.service_requests (tutor_id, created_at desc);
create index service_requests_pet_idx
  on public.service_requests (pet_id, created_at desc);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete restrict,
  professional_id uuid not null references public.professionals (id) on delete restrict,
  slot_id uuid not null references public.availability_slots (id) on delete restrict,
  equipment_id uuid references public.equipment (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending_acceptance'
    check (status in ('pending_acceptance', 'accepted', 'rejected', 'confirmed')),
  response_note text,
  responded_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (slot_id, id),
  exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending_acceptance', 'accepted', 'confirmed')),
  exclude using gist (
    equipment_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (
    equipment_id is not null
    and status in ('pending_acceptance', 'accepted', 'confirmed')
  )
);

create unique index assignments_one_active_per_request_idx
  on public.assignments (request_id)
  where status in ('pending_acceptance', 'accepted', 'confirmed');

create index assignments_professional_status_idx
  on public.assignments (professional_id, status, starts_at desc);

create table public.request_status_history (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.service_requests (id) on delete restrict,
  old_status text,
  new_status text not null,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index request_status_history_request_created_idx
  on public.request_status_history (request_id, created_at desc);

insert into public.sectors (name)
values
  ('Sector Norte'),
  ('Sector Chapinero'),
  ('Sector Occidente'),
  ('Sector Sur')
on conflict (name) do nothing;

insert into public.services (name)
values
  ('Ecografía abdominal'),
  ('Consulta general')
on conflict (name) do nothing;

insert into public.service_equipment_requirements (service_id, equipment_type)
select id, 'portable_ultrasound'
from public.services
where name = 'Ecografía abdominal'
on conflict do nothing;

create or replace function public.is_huellas_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.active
  );
$$;

create or replace function public.is_huellas_coordinator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.active
      and p.role in ('coordinator', 'admin')
  );
$$;

create or replace function public.is_huellas_own_professional(p_professional_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.professionals p
    join public.profiles profile on profile.id = p.profile_id
    where p.id = p_professional_id
      and p.active
      and profile.id = (select auth.uid())
      and profile.active
      and profile.role = 'professional'
  );
$$;

create or replace function public.is_huellas_assigned_professional(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.professionals p on p.id = a.professional_id
    join public.profiles profile on profile.id = p.profile_id
    where a.request_id = p_request_id
      and a.status in ('pending_acceptance', 'accepted', 'confirmed')
      and p.active
      and profile.id = (select auth.uid())
      and profile.active
      and profile.role = 'professional'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.record_request_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.request_status_history (request_id, old_status, new_status, actor_id)
    values (new.id, null, new.status, (select auth.uid()));
  elsif new.status is distinct from old.status then
    insert into public.request_status_history (request_id, old_status, new_status, actor_id)
    values (new.id, old.status, new.status, (select auth.uid()));
  end if;
  return new;
end;
$$;

create or replace function public.validate_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'por_asignar' then
      raise exception 'New requests must start in por_asignar';
    end if;
    return new;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'por_asignar' and exists (
    select 1 from public.assignments a
    where a.request_id = new.id
      and a.status in ('pending_acceptance', 'accepted', 'confirmed')
  ) then
    raise exception 'An active assignment must be rejected before the request can return to por_asignar';
  elsif new.status = 'pendiente_aceptacion' and not exists (
    select 1 from public.assignments a
    where a.request_id = new.id and a.status = 'pending_acceptance'
  ) then
    raise exception 'A pending assignment is required for pendiente_aceptacion';
  elsif new.status = 'aceptada_profesional' and not exists (
    select 1 from public.assignments a
    where a.request_id = new.id and a.status = 'accepted'
  ) then
    raise exception 'An accepted assignment is required for aceptada_profesional';
  elsif new.status = 'confirmada' and not exists (
    select 1 from public.assignments a
    where a.request_id = new.id and a.status = 'confirmed'
  ) then
    raise exception 'A confirmed assignment is required for confirmada';
  end if;

  return new;
end;
$$;

create or replace function public.prepare_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.availability_slots%rowtype;
  v_request public.service_requests%rowtype;
begin
  select * into v_slot
  from public.availability_slots
  where id = new.slot_id
  for update;

  if not found or v_slot.status <> 'available' then
    raise exception 'The selected availability slot is not available';
  end if;

  if v_slot.professional_id <> new.professional_id then
    raise exception 'The selected professional does not own this availability slot';
  end if;

  select * into v_request
  from public.service_requests
  where id = new.request_id
  for update;

  if not found or v_request.status <> 'por_asignar' then
    raise exception 'Only requests in por_asignar can be assigned';
  end if;

  if v_slot.starts_at < v_request.requested_start_at
    or v_slot.ends_at > v_request.requested_end_at then
    raise exception 'The selected slot is outside the requested time window';
  end if;

  if not exists (
    select 1
    from public.professionals p
    join public.professional_services ps on ps.professional_id = p.id
    where p.id = new.professional_id
      and p.active
      and ps.service_id = v_request.service_id
  ) then
    raise exception 'The professional is not active or not qualified for this service';
  end if;

  if exists (
    select 1
    from public.service_equipment_requirements requirement
    where requirement.service_id = v_request.service_id
      and not exists (
        select 1
        from public.equipment e
        join public.professional_equipment pe on pe.equipment_id = e.id
        where e.id = new.equipment_id
          and e.equipment_type = requirement.equipment_type
          and e.status = 'active'
          and pe.professional_id = new.professional_id
          and pe.assigned_from <= v_slot.starts_at
          and (pe.assigned_until is null or pe.assigned_until >= v_slot.ends_at)
      )
  ) then
    raise exception 'The required equipment is not assigned to this professional for the selected slot';
  end if;

  if new.equipment_id is not null and not exists (
    select 1
    from public.equipment e
    join public.professional_equipment pe on pe.equipment_id = e.id
    where e.id = new.equipment_id
      and e.status = 'active'
      and pe.professional_id = new.professional_id
      and pe.assigned_from <= v_slot.starts_at
      and (pe.assigned_until is null or pe.assigned_until >= v_slot.ends_at)
  ) then
    raise exception 'The selected equipment is not assigned to this professional for the selected slot';
  end if;

  new.starts_at := v_slot.starts_at;
  new.ends_at := v_slot.ends_at;
  new.status := 'pending_acceptance';
  new.created_by := coalesce(new.created_by, (select auth.uid()));
  return new;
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

  if new.status is not distinct from old.status then
    if new.response_note is distinct from old.response_note
      and not public.is_huellas_own_professional(old.professional_id) then
      raise exception 'Only the assigned professional can edit the response note';
    end if;
    return new;
  end if;

  if old.status = 'pending_acceptance'
    and new.status in ('accepted', 'rejected')
    and public.is_huellas_own_professional(old.professional_id) then
    new.responded_at := coalesce(new.responded_at, now());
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

create or replace function public.sync_assignment_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status = 'rejected' then
    update public.availability_slots
    set status = 'available'
    where id = new.slot_id;
    update public.service_requests
    set status = 'por_asignar'
    where id = new.request_id;
  elsif new.status = 'accepted' then
    update public.service_requests
    set status = 'aceptada_profesional'
    where id = new.request_id;
  elsif new.status = 'confirmed' then
    update public.service_requests
    set status = 'confirmada'
    where id = new.request_id;
  end if;

  return new;
end;
$$;

create or replace function public.respond_to_assignment(
  p_assignment_id uuid,
  p_accept boolean,
  p_response_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.assignments a
    join public.professionals p on p.id = a.professional_id
    join public.profiles profile on profile.id = p.profile_id
    where a.id = p_assignment_id
      and a.status = 'pending_acceptance'
      and profile.id = (select auth.uid())
      and profile.role = 'professional'
      and profile.active
      and p.active
  ) then
    raise exception 'No pending assignment found for the authenticated professional';
  end if;

  update public.assignments
  set status = case when p_accept then 'accepted' else 'rejected' end,
      response_note = nullif(btrim(p_response_note), ''),
      responded_at = now()
  where id = p_assignment_id
    and status = 'pending_acceptance';

  if not found then
    raise exception 'The assignment has already been answered';
  end if;
end;
$$;

create or replace function public.confirm_service_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment_id uuid;
begin
  if not public.is_huellas_coordinator() then
    raise exception 'Only a coordinator can confirm a service request';
  end if;

  select id into v_assignment_id
  from public.assignments
  where request_id = p_request_id
    and status = 'accepted'
  for update;

  if not found then
    raise exception 'No accepted assignment is available for this request';
  end if;

  update public.assignments
  set status = 'confirmed'
  where id = v_assignment_id;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger tutors_set_updated_at
  before update on public.tutors
  for each row execute function public.set_updated_at();
create trigger pets_set_updated_at
  before update on public.pets
  for each row execute function public.set_updated_at();
create trigger professionals_set_updated_at
  before update on public.professionals
  for each row execute function public.set_updated_at();
create trigger equipment_set_updated_at
  before update on public.equipment
  for each row execute function public.set_updated_at();
create trigger service_requests_set_updated_at
  before update on public.service_requests
  for each row execute function public.set_updated_at();

create trigger service_requests_validate_status
  before insert or update of status on public.service_requests
  for each row execute function public.validate_request_status();
create trigger service_requests_record_status
  after insert or update of status on public.service_requests
  for each row execute function public.record_request_status_change();

create trigger assignments_prepare
  before insert on public.assignments
  for each row execute function public.prepare_assignment();
create trigger assignments_validate_update
  before update on public.assignments
  for each row execute function public.validate_assignment_update();
create trigger assignments_sync_status
  after insert or update of status on public.assignments
  for each row execute function public.sync_assignment_status();

alter table public.profiles enable row level security;
alter table public.tutors enable row level security;
alter table public.tutor_private_data enable row level security;
alter table public.sectors enable row level security;
alter table public.pets enable row level security;
alter table public.services enable row level security;
alter table public.service_equipment_requirements enable row level security;
alter table public.professionals enable row level security;
alter table public.professional_services enable row level security;
alter table public.equipment enable row level security;
alter table public.professional_equipment enable row level security;
alter table public.availability_slots enable row level security;
alter table public.service_requests enable row level security;
alter table public.assignments enable row level security;
alter table public.request_status_history enable row level security;

create policy profiles_select
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_huellas_coordinator());

create policy tutors_select
  on public.tutors for select to authenticated
  using (
    public.is_huellas_coordinator()
    or exists (
      select 1
      from public.service_requests request
      where request.tutor_id = tutors.id
        and public.is_huellas_assigned_professional(request.id)
    )
  );
create policy tutors_coordinator_insert
  on public.tutors for insert to authenticated
  with check (public.is_huellas_coordinator());
create policy tutors_coordinator_update
  on public.tutors for update to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy tutor_private_data_coordinator_all
  on public.tutor_private_data for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy sectors_select
  on public.sectors for select to authenticated
  using (active or public.is_huellas_coordinator());
create policy sectors_coordinator_manage
  on public.sectors for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy pets_select
  on public.pets for select to authenticated
  using (
    public.is_huellas_coordinator()
    or exists (
      select 1
      from public.service_requests request
      where request.pet_id = pets.id
        and public.is_huellas_assigned_professional(request.id)
    )
  );
create policy pets_coordinator_insert
  on public.pets for insert to authenticated
  with check (public.is_huellas_coordinator());
create policy pets_coordinator_update
  on public.pets for update to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy services_select
  on public.services for select to authenticated
  using (active or public.is_huellas_coordinator());
create policy services_coordinator_manage
  on public.services for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy service_equipment_requirements_select
  on public.service_equipment_requirements for select to authenticated
  using (public.is_huellas_active_user());
create policy service_equipment_requirements_coordinator_manage
  on public.service_equipment_requirements for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy professionals_select
  on public.professionals for select to authenticated
  using ((active and public.is_huellas_active_user()) or public.is_huellas_coordinator());
create policy professionals_coordinator_manage
  on public.professionals for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy professional_services_select
  on public.professional_services for select to authenticated
  using (public.is_huellas_active_user());
create policy professional_services_coordinator_manage
  on public.professional_services for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy equipment_select
  on public.equipment for select to authenticated
  using ((status = 'active' and public.is_huellas_active_user()) or public.is_huellas_coordinator());
create policy equipment_coordinator_manage
  on public.equipment for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy professional_equipment_select
  on public.professional_equipment for select to authenticated
  using (public.is_huellas_active_user());
create policy professional_equipment_coordinator_manage
  on public.professional_equipment for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy availability_slots_select
  on public.availability_slots for select to authenticated
  using (
    public.is_huellas_coordinator()
    or public.is_huellas_own_professional(professional_id)
  );
create policy availability_slots_coordinator_manage
  on public.availability_slots for all to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy service_requests_select
  on public.service_requests for select to authenticated
  using (
    public.is_huellas_coordinator()
    or public.is_huellas_assigned_professional(id)
  );
create policy service_requests_coordinator_insert
  on public.service_requests for insert to authenticated
  with check (public.is_huellas_coordinator());
create policy service_requests_coordinator_update
  on public.service_requests for update to authenticated
  using (public.is_huellas_coordinator())
  with check (public.is_huellas_coordinator());

create policy assignments_select
  on public.assignments for select to authenticated
  using (
    public.is_huellas_coordinator()
    or public.is_huellas_own_professional(professional_id)
  );
create policy assignments_coordinator_insert
  on public.assignments for insert to authenticated
  with check (public.is_huellas_coordinator());
create policy assignments_update
  on public.assignments for update to authenticated
  using (
    public.is_huellas_coordinator()
    or (
      public.is_huellas_own_professional(professional_id)
      and status = 'pending_acceptance'
    )
  )
  with check (
    public.is_huellas_coordinator()
    or (
      public.is_huellas_own_professional(professional_id)
      and status in ('accepted', 'rejected')
    )
  );

create policy request_status_history_select
  on public.request_status_history for select to authenticated
  using (
    public.is_huellas_coordinator()
    or public.is_huellas_assigned_professional(request_id)
  );

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select on public.profiles to authenticated;
grant select, insert, update on
  public.tutors,
  public.tutor_private_data,
  public.sectors,
  public.pets,
  public.services,
  public.service_equipment_requirements,
  public.professionals,
  public.professional_services,
  public.equipment,
  public.professional_equipment,
  public.availability_slots,
  public.service_requests
to authenticated;
grant select, insert on public.assignments to authenticated;
grant update (status, response_note, responded_at) on public.assignments to authenticated;
grant select on public.request_status_history to authenticated;
grant usage, select on all sequences in schema public to authenticated;

revoke all on function public.is_huellas_active_user() from public, anon;
revoke all on function public.is_huellas_coordinator() from public, anon;
revoke all on function public.is_huellas_own_professional(uuid) from public, anon;
revoke all on function public.is_huellas_assigned_professional(uuid) from public, anon;
revoke all on function public.respond_to_assignment(uuid, boolean, text) from public, anon;
revoke all on function public.confirm_service_request(uuid) from public, anon;
grant execute on function public.is_huellas_active_user() to authenticated;
grant execute on function public.is_huellas_coordinator() to authenticated;
grant execute on function public.is_huellas_own_professional(uuid) to authenticated;
grant execute on function public.is_huellas_assigned_professional(uuid) to authenticated;
grant execute on function public.respond_to_assignment(uuid, boolean, text) to authenticated;
grant execute on function public.confirm_service_request(uuid) to authenticated;

commit;
