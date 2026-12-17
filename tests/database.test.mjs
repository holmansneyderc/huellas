import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { asUser, createDatabase, createFixtures } from './database.mjs';

let db, ids;
before(async () => { db = await createDatabase(); ids = await createFixtures(db); });
after(async () => db?.close());

function register(role, document, service = 'Consulta general') {
  return asUser(db, role, tx => tx.query(`select * from create_service_request('Tutora QA',$1,'0000000','Can QA','dog','Criollo','male',$2,'Casa QA','Sector Norte','2099-08-12 14:00-05','2099-08-12 16:00-05')`, [document,service])).then(r => r.rows[0].request_id);
}
async function reserve(requestId, equipmentId = null) {
  const result = await asUser(db, ids.coordinator, tx => tx.query(`insert into assignments (request_id,professional_id,slot_id,equipment_id) values ($1,$2,$3,$4) returning id`, [requestId,ids.professionalId,ids.slotId,equipmentId]));
  return result.rows[0].id;
}
function respond(role, assignment, accept) {
  return asUser(db, role, tx => tx.query('select respond_to_assignment($1,$2)', [assignment,accept]));
}
function confirm(role, request) {
  return asUser(db, role, tx => tx.query('select confirm_service_request($1)', [request]));
}
async function status(request) {
  return (await db.query('select status from service_requests where id=$1', [request])).rows[0].status;
}

test('solo coordinación activa registra y un alta inválida revierte tutor y mascota', async () => {
  for (const role of [null,ids.inactive,ids.professional]) await assert.rejects(register(role,'0990'));
  await assert.rejects(register(ids.coordinator,'0990','Servicio inexistente'));
  assert.equal((await db.query('select count(*)::int as n from tutors')).rows[0].n, 0);
});

test('normaliza el documento y reutiliza tutor y mascota sin duplicarlos', async () => {
  const first = await register(ids.coordinator,'100.200');
  const second = await register(ids.coordinator,'100200');
  assert.notEqual(first,second);
  const result = await db.query('select count(distinct tutor_id)::int as tutors, count(distinct pet_id)::int as pets from service_requests where id=any($1::uuid[])', [[first,second]]);
  assert.deepEqual(result.rows[0], {tutors:1,pets:1});
});

test('reserva con equipo, evita doble reserva, libera tras rechazo y confirma una aceptación', async () => {
  const first = await register(ids.coordinator,'555','Ecografía abdominal');
  const second = await register(ids.coordinator,'556');
  await assert.rejects(reserve(first), /equipment/i);
  const assigned = await reserve(first,ids.equipmentId);
  assert.equal(await status(first),'pendiente_aceptacion');
  assert.equal((await db.query('select status from availability_slots where id=$1',[ids.slotId])).rows[0].status,'reserved');
  await assert.rejects(reserve(second));
  assert.equal(await status(second),'por_asignar');
  await assert.rejects(confirm(ids.coordinator,first));
  for (const role of [ids.coordinator, ids.unassigned]) await assert.rejects(respond(role,assigned,true));
  assert.equal((await asUser(db,ids.unassigned,tx => tx.query('select id from service_requests'))).rows.length,0);
  assert.equal((await asUser(db,ids.professional,tx => tx.query('select * from tutor_private_data'))).rows.length,0);
  await respond(ids.professional,assigned,false);
  assert.equal(await status(first),'por_asignar');
  const accepted = await reserve(second);
  await respond(ids.professional,accepted,true);
  assert.equal(await status(second),'aceptada_profesional');
  await assert.rejects(respond(ids.professional,accepted,false));
  await assert.rejects(confirm(ids.professional,second));
  await confirm(ids.coordinator,second);
  assert.equal(await status(second),'confirmada');
  const history = await db.query('select new_status from request_status_history where request_id=$1 order by id',[second]);
  assert.deepEqual(history.rows.map(row => row.new_status),['por_asignar','pendiente_aceptacion','aceptada_profesional','confirmada']);
});

test('la agenda por rol muestra el folio confirmado, protege la cédula y excluye asignaciones ajenas', async () => {
  const list = role => asUser(db,role,tx => tx.query('select cedula,estado from huellas_agenda'));
  const own = await list(ids.professional);
  assert.deepEqual(own.rows,[{cedula:'',estado:'confirmada'}]);
  assert.deepEqual((await list(ids.unassigned)).rows,[]);
  assert.deepEqual((await list(ids.inactive)).rows,[]);
  await assert.rejects(list(null));
  assert.ok((await list(ids.coordinator)).rows.some(row => row.cedula === '556' && row.estado === 'confirmada'));
});
