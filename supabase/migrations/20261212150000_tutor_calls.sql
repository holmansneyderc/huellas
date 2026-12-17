begin;

create table public.tutor_calls (
  id uuid primary key,
  request_id uuid not null references public.service_requests(id) on delete restrict,
  outcome text not null check (outcome in ('contactado', 'sin_respuesta', 'numero_incorrecto')),
  note text check (length(note) between 1 and 1000),
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  recorded_at timestamptz not null default clock_timestamp()
);
create index tutor_calls_request_time on public.tutor_calls(request_id, recorded_at desc, id desc);

alter table public.tutor_calls enable row level security;
revoke all on public.tutor_calls from public, anon, authenticated;
grant select on public.tutor_calls to authenticated;
create policy tutor_calls_coordinator_read on public.tutor_calls for select to authenticated
  using (public.is_huellas_coordinator());

create function public.huellas_record_tutor_call(p_id uuid, p_request_id uuid, p_outcome text, p_note text default null)
returns public.tutor_calls language plpgsql security definer set search_path = ''
as $$
declare
  existing public.tutor_calls%rowtype;
  actor uuid := auth.uid();
  clean_note text := nullif(btrim(p_note), '');
begin
  if not public.is_huellas_coordinator() then
    raise exception using errcode='42501', message='Se requiere un perfil activo de coordinación.';
  end if;
  if p_id is null or p_request_id is null or p_outcome is null or p_outcome not in ('contactado','sin_respuesta','numero_incorrecto') then
    raise exception 'Indica la solicitud y el resultado de la llamada.';
  end if;
  if length(clean_note)>1000 then raise exception 'La nota admite hasta 1000 caracteres.'; end if;
  insert into public.tutor_calls(id,request_id,outcome,note,recorded_by)
  values(p_id,p_request_id,p_outcome,clean_note,actor)
  on conflict (id) do nothing returning * into existing;
  if not found then
    select * into strict existing from public.tutor_calls where id=p_id;
    if existing.request_id<>p_request_id or existing.outcome<>p_outcome or existing.recorded_by<>actor
       or existing.note is distinct from clean_note then
      raise exception 'El identificador de la llamada ya corresponde a otro registro.';
    end if;
  end if;
  return existing;
end;
$$;
revoke all on function public.huellas_record_tutor_call(uuid,uuid,text,text) from public,anon;
grant execute on function public.huellas_record_tutor_call(uuid,uuid,text,text) to authenticated;

commit;
