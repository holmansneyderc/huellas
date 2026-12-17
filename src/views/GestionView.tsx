import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import * as db from '../data/veterinarios';

type Data = Awaited<ReturnType<typeof db.loadManagement>>;
const sections = ['Veterinarios', 'Cupos', 'Equipos', 'Servicios', 'Sectores'] as const;
type Section = (typeof sections)[number];
const action =
  'rounded bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm cursor-pointer';
const secondary =
  'rounded border border-light-outline-variant text-light-primary px-gutter-md py-gutter-xs cursor-pointer';
const states: Record<string, string> = {
  available: 'Disponible',
  reserved: 'Reservado',
  cancelled: 'Cancelado',
  blocked: 'Bloqueado',
  active: 'Activo',
  maintenance: 'En mantenimiento',
  retired: 'Retirado',
};
const localDate = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});
function bogotaInput(value: string, type: 'date' | 'time') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const part = (key: string) => parts.find((p) => p.type === key)?.value;
  return type === 'date'
    ? `${part('year')}-${part('month')}-${part('day')}`
    : `${part('hour')}:${part('minute')}`;
}
const value = (form: FormData, key: string) => String(form.get(key) ?? '').trim();

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-gutter-xs font-label">
      {label}
      {children}
    </label>
  );
}
function Row({ children, control }: { children: ReactNode; control?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-gutter-sm flex-wrap border-b border-light-outline-variant py-gutter-md">
      <div className="min-w-0 break-words">{children}</div>
      {control}
    </li>
  );
}

export function GestionView({ onNewRequest }: { onNewRequest: () => void }) {
  const [section, setSection] = useState<Section>('Veterinarios');
  const [data, setData] = useState<Data | null>(null);
  const [editing, setEditing] = useState('');
  const [slotProfessional, setSlotProfessional] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [formVersion, setFormVersion] = useState(0);
  useEffect(() => {
    let current = true;
    setBusy(true);
    db.loadManagement()
      .then((result) => {
        if (current) {
          setData(result);
          setError('');
        }
      })
      .catch((err) => {
        if (current) {
          setData(null);
          setError(err.message);
        }
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [reload]);

  function open(target: Section) {
    setSection(target);
    setSlotProfessional('');
    setEditing('');
    setSearch('');
    setNotice('');
    setError('');
  }
  async function save(work: () => Promise<void>, success: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
      setBusy(false);
      return;
    }
    setNotice(success);
    setEditing('');
    setFormVersion((n) => n + 1);
    setReload((n) => n + 1);
  }
  const slot = data?.slots.find((s) => s.id === editing);
  const activeServices = data?.services.filter((s) => s.active) ?? [];
  const defaultService =
    activeServices.find((s) => s.name.toLowerCase() === 'consulta general') ??
    (activeServices.length === 1 ? activeServices[0] : undefined);
  const veterinarian = data?.professionals.find((item) => item.id === editing);
  const equipment = data?.equipment.find((item) => item.id === editing);
  const service = data?.services.find((item) => item.id === editing);
  const sector = data?.sectors.find((item) => item.id === editing);
  const edit = (id: string) => (
    <button
      type="button"
      className={secondary}
      onClick={() => {
        setEditing(id);
        setNotice('');
        setError('');
      }}
    >
      Editar
    </button>
  );
  const matches = (text: string) =>
    text.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es'));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => value(form, key);
    const name = get('name');
    const active = form.has('active');
    switch (section) {
      case 'Veterinarios': {
        const serviceIds = form.getAll('services').map(String);
        if (!serviceIds.length) {
          setError('Selecciona al menos un servicio habilitado.');
          return;
        }
        const details = {
          name,
          title: get('title') || 'Veterinario',
          sectorId: get('sector') || null,
          email: get('email'),
          serviceIds,
          equipmentIds: form.getAll('equipment').map(String),
        };
        if (editing) {
          void save(
            () => db.saveVeterinarian({ ...details, id: editing, active }),
            'Veterinario actualizado.',
          );
        } else {
          void save(
            () => db.createVeterinarian(details),
            'Veterinario registrado con cuatro horarios para mañana.',
          );
        }
        return;
      }
      case 'Cupos': {
        const startsAt = get('date') + 'T' + get('start') + ':00-05:00';
        const endsAt = get('date') + 'T' + get('end') + ':00-05:00';
        if (Date.parse(endsAt) <= Date.parse(startsAt)) {
          setError('La hora de fin debe ser posterior al inicio.');
          return;
        }
        const details = {
          professionalId: get('professional'),
          sectorId: get('sector') || null,
          startsAt,
          endsAt,
        };
        if (editing)
          void save(() => db.updateSlot({ ...details, id: editing }), 'Cupo actualizado.');
        else void save(() => db.createSlot(details), 'Cupo creado.');
        return;
      }
      case 'Equipos':
        void save(
          () =>
            db.saveEquipment({
              id: editing || undefined,
              name,
              type: get('type'),
              serial: get('serial'),
              status: get('status') as 'active' | 'maintenance' | 'retired',
            }),
          'Equipo guardado.',
        );
        return;
      case 'Servicios':
        void save(
          () =>
            db.saveService({
              id: editing || undefined,
              name,
              active,
              duration: Number(get('duration')),
              requiresUltrasound: form.has('ultrasound'),
            }),
          'Servicio guardado.',
        );
        return;
      case 'Sectores':
        void save(
          () => db.saveSector({ id: editing || undefined, name, active }),
          'Sector guardado.',
        );
    }
  }

  return (
    <main className="management w-full max-w-7xl mx-auto px-page-margin py-gutter-xl">
      <h1 className="font-headline text-headline-lg">Veterinarios y cupos</h1>
      <nav
        aria-label="Módulos de coordinación"
        className="flex flex-wrap gap-gutter-sm my-gutter-lg"
      >
        {sections.map((tab) => (
          <button
            type="button"
            key={tab}
            onClick={() => open(tab)}
            aria-pressed={tab === section}
            className={tab === section ? action : secondary}
          >
            {tab}
          </button>
        ))}
      </nav>
      {error && (
        <p role="alert" className="text-light-error py-gutter-sm">
          {error}{' '}
          <button className="underline" onClick={() => setReload((n) => n + 1)}>
            Actualizar datos
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="py-gutter-sm">
          {notice}
          {notice.startsWith('Veterinario registrado') && (
            <button
              type="button"
              className="ml-2 text-light-primary underline"
              onClick={onNewRequest}
            >
              Crear solicitud
            </button>
          )}
        </p>
      )}
      {busy && <p role="status">Actualizando…</p>}
      {data && (
        <fieldset disabled={busy} className="min-w-0 grid gap-gutter-lg lg:grid-cols-2 items-start">
          <form
            key={section + editing + formVersion}
            onSubmit={submit}
            className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-md">
              {section === 'Cupos'
                ? editing
                  ? 'Editar cupo'
                  : 'Crear cupo'
                : (editing ? 'Editar ' : 'Registrar ') +
                  {
                    Veterinarios: 'veterinario',
                    Sectores: 'sector',
                    Servicios: 'servicio',
                    Equipos: 'equipo',
                  }[section]}
            </h2>
            {section !== 'Cupos' && (
              <Field
                label={
                  {
                    Veterinarios: 'Nombre del veterinario',
                    Equipos: 'Nombre del equipo',
                    Servicios: 'Nombre del servicio',
                    Sectores: 'Nombre del sector',
                  }[section]
                }
              >
                <input
                  name="name"
                  required
                  maxLength={160}
                  defaultValue={
                    veterinarian?.name ?? equipment?.name ?? service?.name ?? sector?.name ?? ''
                  }
                />
              </Field>
            )}
            {section === 'Veterinarios' && (
              <>
                <fieldset>
                  <legend className="font-label">Servicios habilitados</legend>
                  {data.services
                    .filter((s) => s.active || veterinarian?.serviceIds.includes(s.id))
                    .map((s) => (
                      <label key={s.id} className="block">
                        <input
                          type="checkbox"
                          name="services"
                          value={s.id}
                          defaultChecked={
                            veterinarian
                              ? veterinarian.serviceIds.includes(s.id)
                              : defaultService?.id === s.id
                          }
                        />{' '}
                        {s.name}
                      </label>
                    ))}
                </fieldset>
                {!editing && (
                  <p className="text-body-sm">
                    Se crearán cuatro horarios para mañana en hora de Bogotá: 08:00, 10:00, 14:00 y
                    16:00.
                  </p>
                )}
                <details className="rounded border border-light-outline-variant px-gutter-md py-gutter-sm">
                  <summary className="cursor-pointer font-label">
                    Datos y equipos opcionales
                  </summary>
                  <div className="mt-gutter-sm flex flex-col gap-gutter-md">
                    <Field label="Correo del veterinario">
                      <input name="email" type="email" defaultValue={veterinarian?.email ?? ''} />
                    </Field>
                    <Field label="Título profesional">
                      <input name="title" defaultValue={veterinarian?.title ?? ''} />
                    </Field>
                    <Field label="Sector base">
                      <select name="sector" defaultValue={veterinarian?.sectorId || ''}>
                        <option value="">Sin sector preferente</option>
                        {data.sectors
                          .filter((s) => s.active || s.id === veterinarian?.sectorId)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <fieldset>
                      <legend className="font-label">Equipos asignados</legend>
                      {data.equipment
                        .filter(
                          (e) => e.status === 'active' || veterinarian?.equipmentIds.includes(e.id),
                        )
                        .map((e) => (
                          <label key={e.id} className="block">
                            <input
                              type="checkbox"
                              name="equipment"
                              value={e.id}
                              defaultChecked={veterinarian?.equipmentIds.includes(e.id)}
                            />{' '}
                            {e.name} {e.serial}
                          </label>
                        ))}
                      {!data.equipment.length && (
                        <p>Registra el equipo en la pestaña Equipos para poder asignarlo.</p>
                      )}
                    </fieldset>
                  </div>
                </details>
              </>
            )}
            {section === 'Cupos' && (
              <>
                <Field label="Profesional">
                  <select name="professional" required defaultValue={slot?.professionalId ?? slotProfessional}>
                    <option value="">Selecciona un profesional</option>
                    {data.professionals
                      .filter((p) => p.active)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Sector del cupo">
                  <select name="sector" defaultValue={slot?.sectorId ?? ''}>
                    <option value="">Todos los sectores</option>
                    {data.sectors
                      .filter((s) => s.active)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Fecha del cupo">
                  <input
                    type="date"
                    name="date"
                    required
                    defaultValue={slot ? bogotaInput(slot.startsAt, 'date') : ''}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-gutter-md">
                  <Field label="Hora de inicio">
                    <input
                      name="start"
                      type="time"
                      required
                      defaultValue={slot ? bogotaInput(slot.startsAt, 'time') : ''}
                    />
                  </Field>
                  <Field label="Hora de fin">
                    <input
                      name="end"
                      type="time"
                      required
                      defaultValue={slot ? bogotaInput(slot.endsAt, 'time') : ''}
                    />
                  </Field>
                </div>
                <p className="text-body-sm">Hora de Bogotá.</p>
              </>
            )}
            {section === 'Equipos' && (
              <>
                <Field label="Tipo de equipo">
                  <select name="type" defaultValue={equipment?.type ?? 'portable_ultrasound'}>
                    <option value="portable_ultrasound">Ecógrafo portátil</option>
                    <option value="clinical_kit">Maletín clínico</option>
                    {equipment &&
                      !['portable_ultrasound', 'clinical_kit'].includes(equipment.type) && (
                        <option>{equipment.type}</option>
                      )}
                  </select>
                </Field>
                <Field label="Número de serie">
                  <input name="serial" defaultValue={equipment?.serial ?? ''} />
                </Field>
                <Field label="Estado del equipo">
                  <select name="status" defaultValue={equipment?.status ?? 'active'}>
                    {['active', 'maintenance', 'retired'].map((s) => (
                      <option key={s} value={s}>
                        {states[s]}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            {section === 'Servicios' && (
              <>
                <Field label="Duración en minutos">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    name="duration"
                    defaultValue={service?.duration ?? 60}
                  />
                </Field>
                <label>
                  <input
                    type="checkbox"
                    name="ultrasound"
                    defaultChecked={service?.requiresUltrasound}
                  />{' '}
                  Requiere ecógrafo portátil
                </label>
              </>
            )}
            {(section === 'Sectores' ||
              section === 'Servicios' ||
              (section === 'Veterinarios' && editing)) && (
              <label>
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={veterinarian?.active ?? sector?.active ?? service?.active ?? true}
                />{' '}
                Activo
              </label>
            )}
            <div className="flex flex-wrap gap-gutter-md">
              <button className={action} type="submit">
                {editing
                  ? 'Guardar cambios'
                  : {
                      Veterinarios: 'Registrar veterinario',
                      Cupos: 'Crear cupo',
                      Equipos: 'Registrar equipo',
                      Servicios: 'Registrar servicio',
                      Sectores: 'Registrar sector',
                    }[section]}
              </button>
              {editing && (
                <button type="button" className={secondary} onClick={() => setEditing('')}>
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <h2 className="font-headline text-title-md">
                {section === 'Veterinarios'
                  ? 'Directorio de veterinarios'
                  : {
                      Cupos: 'Cupos registrados',
                      Equipos: 'Equipos registrados',
                      Servicios: 'Servicios registrados',
                      Sectores: 'Sectores registrados',
                    }[section]}
              </h2>
              <button type="button" className={secondary} onClick={() => setReload((n) => n + 1)}>
                Actualizar
              </button>
            </div>
            <Field label="Buscar en el listado">
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Field>
            <ul className="management-list">
              {section === 'Veterinarios' && (
                <>
                  {data.professionals
                    .filter((p) => matches(p.name + ' ' + (p.email ?? '')))
                    .map((p) => (
                      <Row
                        key={p.id}
                        control={
                          <div className="flex gap-gutter-sm">
                            <button
                              type="button"
                              className={secondary}
                              onClick={() => {
                                open('Cupos');
                                setSlotProfessional(p.id);
                                setSearch(p.name);
                              }}
                            >
                              Ver horarios
                            </button>
                            {edit(p.id)}
                          </div>
                        }
                      >
                        <strong>{p.name}</strong>
                        <p>
                          {p.title} · {p.active ? 'Activo' : 'Inactivo'}
                        </p>
                        <p>
                          {data.services
                            .filter((s) => p.serviceIds.includes(s.id))
                            .map((s) => s.name)
                            .join(' · ')}
                        </p>
                      </Row>
                    ))}
                  {data.invitations
                    .filter((i) => matches(i.name + ' ' + i.email))
                    .map((i) => (
                      <Row
                        key={i.id}
                        control={
                          <button
                            className={secondary}
                            onClick={() =>
                              void save(() => db.cancelInvitation(i.id), 'Invitación cancelada.')
                            }
                          >
                            Cancelar invitación
                          </button>
                        }
                      >
                        <strong>{i.name}</strong>
                        <p>{i.email} · Pendiente de activación</p>
                      </Row>
                    ))}
                </>
              )}
              {section === 'Cupos' &&
                data.slots
                  .map((s) => ({
                    s,
                    name: data.professionals.find((p) => p.id === s.professionalId)?.name ?? '',
                    date: localDate.format(new Date(s.startsAt)),
                  }))
                  .filter((row) => matches(row.name + ' ' + row.date))
                  .map(({ s, name, date }) => (
                    <Row
                      key={s.id}
                      control={
                        s.status === 'available' && (
                          <div className="flex gap-gutter-sm">
                            {edit(s.id)}
                            <button
                              className={secondary}
                              onClick={() =>
                                void save(() => db.cancelSlot(s.id), 'Cupo cancelado.')
                              }
                            >
                              Cancelar cupo
                            </button>
                          </div>
                        )
                      }
                    >
                      <strong>{name}</strong>
                      <p>
                        {date} –{' '}
                        {new Date(s.endsAt).toLocaleTimeString('es-CO', {
                          timeZone: 'America/Bogota',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · {states[s.status] ?? s.status}
                      </p>
                    </Row>
                  ))}
              {section === 'Equipos' &&
                data.equipment
                  .filter((e) => matches(e.name + ' ' + (e.serial ?? '')))
                  .map((e) => (
                    <Row key={e.id} control={edit(e.id)}>
                      <strong>{e.name}</strong>
                      <p>
                        {e.serial} · {states[e.status]}
                      </p>
                    </Row>
                  ))}
              {section === 'Servicios' &&
                data.services
                  .filter((s) => matches(s.name))
                  .map((s) => (
                    <Row key={s.id} control={edit(s.id)}>
                      <strong>{s.name}</strong>
                      <p>
                        {s.duration} min · {s.active ? 'Activo' : 'Inactivo'}
                        {s.requiresUltrasound && ' · Requiere ecógrafo'}
                      </p>
                    </Row>
                  ))}
              {section === 'Sectores' &&
                data.sectors
                  .filter((s) => matches(s.name))
                  .map((s) => (
                    <Row key={s.id} control={edit(s.id)}>
                      <strong>{s.name}</strong>
                      <p>{s.active ? 'Activo' : 'Inactivo'}</p>
                    </Row>
                  ))}
            </ul>
            <p className="empty-directory py-gutter-md">Sin resultados.</p>
          </section>
        </fieldset>
      )}
    </main>
  );
}
