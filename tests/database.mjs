import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

// Reproduce the Supabase roles and identity primitives in a fresh PostgreSQL database.
export async function createDatabase() {
  const db = new PGlite({ extensions: { btree_gist } });
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema extensions;
      create schema auth;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated, anon;
      set search_path = public, extensions;
    `);
    const directory = new URL('../supabase/migrations/', import.meta.url);
    for (const name of (await readdir(directory)).filter(n => n.endsWith('.sql')).sort()) {
      await db.exec(await readFile(new URL(name, directory), 'utf8'));
    }
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

export async function createFixtures(db) {
  const ids = Object.fromEntries(['coordinator', 'professional', 'inactive', 'unassigned', 'professionalId', 'slotId', 'equipmentId'].map(key => [key, randomUUID()]));
  for (const role of ['coordinator', 'professional', 'inactive', 'unassigned']) {
    await db.query('insert into auth.users (id,email,email_confirmed_at) values ($1,$2,now())', [ids[role],role+'@test.invalid']);
    await db.query('insert into profiles (id, display_name, role, active) values ($1,$2,$3,$4)', [ids[role], `QA ${role}`, role === 'coordinator' || role === 'inactive' ? 'coordinator' : 'professional', role !== 'inactive']);
  }
  await db.query(`insert into professionals (id, profile_id, title, base_sector_id) select $1,$2,'Veterinaria QA',id from sectors where name='Sector Norte'`, [ids.professionalId, ids.professional]);
  await db.query(`insert into professional_services (professional_id, service_id) select $1,id from services`, [ids.professionalId]);
  await db.query(`insert into availability_slots (id,professional_id,sector_id,starts_at,ends_at) select $1,$2,id,'2099-08-12 14:00-05','2099-08-12 15:00-05' from sectors where name='Sector Norte'`, [ids.slotId, ids.professionalId]);
  await db.query(`insert into equipment (id,name,equipment_type) values ($1,'Ecógrafo QA','portable_ultrasound')`, [ids.equipmentId]);
  await db.query(`insert into professional_equipment (professional_id,equipment_id) values ($1,$2)`, [ids.professionalId,ids.equipmentId]);
  return ids;
}

export async function asUser(db, id, execute) {
  return db.transaction(async tx => {
    await tx.exec(id ? 'set local role authenticated' : 'set local role anon');
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id ?? '']);
    return execute(tx);
  });
}
