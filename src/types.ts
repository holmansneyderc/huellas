export type AppView = 'agenda' | 'registrar' | 'asignar' | 'movil';

export type VisitStatus =
  | 'por_asignar'
  | 'pendiente_aceptacion'
  | 'aceptada_profesional'
  | 'confirmada';

export interface Visit {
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

export interface Professional {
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

export interface AppState {
  visits: Visit[];
  activeVisitId: string | null;
  slotConflict: boolean;
}
