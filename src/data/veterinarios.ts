import { restRequest } from './supabaseApi';

export interface Sector {
  id: string;
  name: string;
  active: boolean;
}

export interface Service extends Sector {
  duration: number;
  requiresUltrasound: boolean;
}

export interface Equipment {
  id: string;
  name: string;
  type: string;
  serial: string;
  status: 'active' | 'maintenance' | 'retired';
}

export interface Invitation {
  id: string;
  name: string;
  email: string;
  title: string;
  sectorId: string;
  serviceIds: string[];
}

export interface Veterinarian {
  hasAccount: boolean;
  id: string;
  name: string;
  email?: string;
  title: string;
  sectorId: string | null;
  active: boolean;
  serviceIds: string[];
  equipmentIds: string[];
}

export interface Slot {
  id: string;
  professionalId: string;
  sectorId: string | null;
  startsAt: string;
  endsAt: string;
  status: 'available' | 'blocked' | 'cancelled' | 'reserved';
}

export interface ManagementData {
  sectors: Sector[];
  services: Service[];
  equipment: Equipment[];
  professionals: Veterinarian[];
  invitations: Invitation[];
  slots: Slot[];
}

type IntakeCatalog = Pick<ManagementData, 'sectors' | 'services'>;

function checkCollections(result: unknown, fields: string[]): void {
  if (result === null || typeof result !== 'object' ||
      fields.some(key => !Array.isArray((result as Record<string, unknown>)[key]))) {
    throw new Error('Supabase devolvió un catálogo no válido.');
  }
}

export async function loadIntakeCatalog(): Promise<IntakeCatalog> {
  const result = await restRequest('rpc/huellas_intake_catalog', {});
  checkCollections(result, ['sectors', 'services']);
  return result as IntakeCatalog;
}

export async function loadManagement(): Promise<ManagementData> {
  const result = await restRequest('rpc/huellas_management', {});
  checkCollections(result, ['sectors', 'services', 'equipment', 'professionals', 'invitations', 'slots']);
  return result as ManagementData;
}

async function manage(action: string, data: object): Promise<void> {
  await restRequest('rpc/huellas_manage', { p_action: action, p_data: data });
}

type Editable<T> = Omit<T, 'id'> & { id?: string };

export const saveSector = (sector: Editable<Sector>) => manage('sector', sector);
export const saveService = (service: Editable<Service>) => manage('service', service);
export const saveEquipment = (equipment: Editable<Equipment>) => manage('equipment', equipment);
export const saveVeterinarian = (professional: Omit<Veterinarian, 'hasAccount'>) => manage('veterinarian', professional);
export const inviteVeterinarian = (invitation: Omit<Invitation, 'id'>) => manage('invite', invitation);
export const cancelInvitation = (id: string) => manage('cancel_invitation', { id });
export const createSlot = (slot: Omit<Slot, 'id' | 'status'>) => manage('create_slot', slot);
export const cancelSlot = (id: string) => manage('cancel_slot', { id });


interface NewVeterinarian {
  name: string;
  title?: string;
  email?: string;
  sectorId?: string | null;
  serviceIds: string[];
  equipmentIds?: string[];
}

let pendingRegistration: { data: string; id: string } | null = null;

export async function createVeterinarian(professional: NewVeterinarian): Promise<void> {
  const data = JSON.stringify(professional);
  if (pendingRegistration?.data !== data) pendingRegistration = { data, id: crypto.randomUUID() };
  const registration = pendingRegistration;
  await manage('create_veterinarian', { ...professional, id: registration.id });
  if (pendingRegistration === registration) pendingRegistration = null;
}

export const updateSlot = (slot: Omit<Slot, 'status'>) => manage('update_slot', slot);

export async function loadAvailableWindows(serviceName: string, sectorName: string): Promise<{ date: string; window: string }[]> {
  const rows = await restRequest('rpc/huellas_available_windows', { p_service_name: serviceName, p_sector_name: sectorName });
  if (!Array.isArray(rows) || !rows.every(row => row && typeof row.date === 'string' && typeof row.window === 'string')) {
    throw new Error('No se pudo leer la disponibilidad.');
  }
  return rows;
}
