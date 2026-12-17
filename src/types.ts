export type AppView = 'agenda' | 'registrar' | 'asignar' | 'movil' | 'gestion';

export type VisitStatus =
  | 'por_asignar'
  | 'pendiente_aceptacion'
  | 'aceptada_profesional'
  | 'confirmada';

export interface Visit {
  requestId?: string;
  fechaISO?: string;
  assignmentId?: string;
  professionalHasAccount?: boolean;
  responseSource?: 'coordinator' | 'professional';
  responseActor?: string;
  id: string;
  fecha: string;
  tutor: string;
  cedula: string;
  telefono: string;
  mascota: string;
  especie: string;
  servicio: string;
  requiereEcografo: boolean;
  domicilio: string;
  sector: string;
  franja: string;
  horaCupo: string | null;
  profesional: string | null;
  equipo: string | null;
  estado: VisitStatus;
  nota: string;
}

export interface NewVisitData {
  tutor: string;
  cedula: string;
  telefono: string;
  mascota: string;
  especie: string;
  servicio: string;
  requiereEcografo: boolean;
  domicilio: string;
  sector: string;
  franja: string;
  fechaTentativa: string;
}

export interface Professional {
  slotIds?: Record<string, string>;
  cupos?: string[];
  id: string;
  nombre: string;
  rol: string;
  sectorBase: string;
  habilitaciones: string[];
  equipo: string;
  tieneEcografo: boolean;
  cupoPrincipal: string;
  cupoAlternativo: string;
}
