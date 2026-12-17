import React, { useEffect, useState } from 'react';
import {
  SPECIES_OPTIONS,
  TIME_SLOTS,
  normalizeCedula,
} from '../data/visitas';
import { loadAvailableWindows, loadIntakeCatalog } from '../data/veterinarios';
import { NewVisitData } from '../types';

interface RegistrarSolicitudViewProps {
  onCancel: () => void;
  onSaveVisit: (visitData: NewVisitData, goToAssign: boolean) => Promise<void>;
}

export const RegistrarSolicitudView: React.FC<RegistrarSolicitudViewProps> = ({
  onCancel,
  onSaveVisit,
}) => {
  const [tutor, setTutor] = useState('');
  const [cedula, setCedula] = useState('');
  const [telefono, setTelefono] = useState('');
  const [mascota, setMascota] = useState('');
  const [especie, setEspecie] = useState('');
  const [servicio, setServicio] = useState('');
  const [domicilio, setDomicilio] = useState('');
  const [sector, setSector] = useState('');
  const [franja, setFranja] = useState('');
  const [fechaTentativa, setFechaTentativa] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadIntakeCatalog>> | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setCatalogError('');
    loadIntakeCatalog().then(result => { if (current) setCatalog(result); })
      .catch(err => { if (current) setCatalogError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo.'); });
    return () => { current = false; };
  }, [attempt]);
  const [windows, setWindows] = useState<Array<{date: string; window: string}>>([]);
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  useEffect(() => {
    let current = true;
    setWindows([]);
    setAvailabilityMessage('');
    if (!servicio || !sector) return;
    setAvailabilityMessage('Consultando horarios…');
    loadAvailableWindows(servicio, sector).then(result => {
      if (!current) return;
      setWindows(result);
      setAvailabilityMessage(result.length ? '' : 'No hay horarios disponibles en los próximos 30 días. Puedes guardar la solicitud en la bandeja.');
    }).catch(() => {
      if (current) setAvailabilityMessage('No se pudieron consultar los horarios. Puedes indicar la fecha y franja solicitadas.');
    });
    return () => { current = false; };
  }, [servicio, sector]);

  const services = catalog?.services.map(s => s.name) ?? [];
  const sectors = catalog?.sectors.map(s => s.name) ?? [];
  const isEcografia = !!catalog?.services.find(s => s.name === servicio)?.requiresUltrasound;

  const buildPayload = () => ({
    tutor: tutor.trim(),
    cedula: normalizeCedula(cedula),
    telefono: telefono.trim(),
    mascota: mascota.trim(),
    especie,
    servicio,
    requiereEcografo: isEcografia,
    domicilio: domicilio.trim(),
    sector,
    franja,
    fechaTentativa,
  });

  const saveVisit = async (goToAssign: boolean) => {
    if (isSaving) return;
    const data = buildPayload();
    if (!data.tutor || !data.mascota || !data.domicilio || !/^\d+$/.test(data.cedula) ||
        !/^\+?[\d\s()-]+$/.test(data.telefono) || data.telefono.replace(/\D/g, '').length < 7) {
      setSaveError('Revisa los nombres, la dirección, la cédula numérica y el teléfono de contacto.');
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSaveVisit(data, goToAssign);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'No se pudo guardar la solicitud.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void saveVisit(true);
  };

  const handleSaveToInbox = () => {
    const form = document.getElementById('solicitud-form') as HTMLFormElement | null;
    if (form && !form.reportValidity()) return;
    void saveVisit(false);
  };

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline w-fit cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="font-label text-label-md">Volver a la agenda</span>
          </button>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Registrar nueva solicitud
            </h1>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Ingresa los datos del tutor, la mascota y la franja tentativa para pasar a asignación de profesional.
          </p>
        </div>


      </div>

      <form
        id="solicitud-form"
        onSubmit={handleSubmit}
        aria-busy={isSaving}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-xl"
      >
        {catalogError && <p role="alert">{catalogError} <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>Reintentar</button></p>}
        {!catalog && !catalogError && <p role="status">Cargando sectores y servicios…</p>}
        {saveError && (
          <p className="rounded border border-light-error p-gutter-md text-light-error" role="alert">
            No se pudo confirmar el guardado. {saveError}
          </p>
        )}
        {/* Section 1: Tutor y Contacto */}
        <fieldset className="flex flex-col gap-gutter-md">
          <legend className="font-headline text-headline-sm text-light-on-surface mb-gutter-xs">
            1. Tutor y contacto
          </legend>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nombre del tutor
              </span>
              <input
                type="text"
                value={tutor}
                onChange={(e) => setTutor(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Cédula del tutor
              </span>
              <input
                type="text"
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                inputMode="numeric"
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Celular de contacto
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-gutter-md text-light-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  call
                </span>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  inputMode="numeric"
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </label>
          </div>
        </fieldset>

        {/* Section 2: Mascota y Servicio */}
        <fieldset className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant">
          <legend className="font-headline text-headline-sm text-light-on-surface mb-gutter-xs">
            2. Mascota y servicio solicitado
          </legend>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nombre de la mascota
              </span>
              <input
                type="text"
                value={mascota}
                onChange={(e) => setMascota(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Especie y raza
              </span>
              <select
                value={especie}
                onChange={(e) => setEspecie(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="" disabled>
                  Selecciona especie y raza
                </option>
                {SPECIES_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Servicio
              </span>
              <select
                value={servicio}
                onChange={(e) => setServicio(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="" disabled>
                  Selecciona un servicio
                </option>
                {services.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isEcografia && (
            <div className="rounded-md bg-light-secondary-container px-gutter-lg py-gutter-md flex items-center gap-gutter-md">
              <span
                className="material-symbols-outlined text-light-on-secondary-container shrink-0"
                aria-hidden="true"
              >
                medical_services
              </span>
              <p className="font-body text-body-sm text-light-on-secondary-container">
                <strong>Requisito automático:</strong> La ecografía exige profesional habilitado con{' '}
                <strong>ecógrafo portátil</strong> disponible en su ruta.
              </p>
            </div>
          )}
        </fieldset>

        {/* Section 3: Domicilio, Sector y Franja */}
        <fieldset className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant">
          <legend className="font-headline text-headline-sm text-light-on-surface mb-gutter-xs">
            3. Domicilio, sector y franja tentativa
          </legend>
          <div className="grid sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Dirección de domicilio
              </span>
              <input
                type="text"
                value={domicilio}
                onChange={(e) => setDomicilio(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Sector
              </span>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="" disabled>
                  Selecciona un sector
                </option>
                {sectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {servicio && sector && <div className="rounded bg-light-surface-container-low p-gutter-md">
            {windows.length > 0
              ? <label className="flex flex-col gap-gutter-xs"><span className="font-label">Usar un horario disponible</span>
                <select className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-sm"
                  value={windows.some(w => w.date === fechaTentativa && w.window === franja) ? fechaTentativa + '|' + franja : ''}
                  onChange={event => { if (event.target.value) { const [date, window] = event.target.value.split('|'); setFechaTentativa(date); setFranja(window); } }}>
                  <option value="">Selecciona fecha y franja</option>
                  {windows.map(w => <option key={w.date+w.window} value={w.date+'|'+w.window}>{w.date} · {w.window}</option>)}
                </select></label>
              : <p role="status">{availabilityMessage}</p>}
          </div>}
          <div className="grid sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Fecha tentativa
              </span>
              <input
                type="date"
                value={fechaTentativa}
                onChange={(e) => setFechaTentativa(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Franja tentativa
              </span>
              <select
                value={franja}
                onChange={(e) => setFranja(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="" disabled>
                  Selecciona una franja
                </option>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>

        {/* Form Actions */}
        <div className="pt-gutter-lg border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={onCancel}
            className="px-gutter-lg py-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors duration-120 cursor-pointer"
          >
            Cancelar
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-md">
            <button
              type="button"
              onClick={handleSaveToInbox}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <span className="font-label text-label-lg">
                {isSaving ? 'Guardando...' : 'Guardar en bandeja por asignar'}
              </span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <span className="font-label text-label-lg">
                {isSaving ? 'Guardando...' : 'Guardar y asignar profesional'}
              </span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </div>
      </form>
    </main>
  );
};
