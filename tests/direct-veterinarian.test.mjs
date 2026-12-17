import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asUser, createDatabase, createFixtures } from './database.mjs';

test('alta sin cuenta, cuatro reservas iniciales y gestión de la visita por coordinación', async t => {
  const db = await createDatabase();
  t.after(() => db.close());
  const ids = await createFixtures(db);
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  const acting = (id,sql,args) => asUser(db,id,tx => tx.query(sql,args));
  const manage = (action, data, actor = ids.coordinator) => acting(actor,
    'select huellas_manage($1,$2::jsonb)', [action,JSON.stringify(data)]);
  const directory = async () => (await acting(ids.coordinator,'select huellas_management() as dir')).rows[0].dir;
  const [{id:service}] = await query("select id from services where name='Consulta general'");
  const [{id:sector}] = await query("select id from sectors where name='Sector Norte'");
  const [{n:authBefore}] = await query('select count(*)::int as n from auth.users');
  const form = {name:'Veterinaria sin usuario QA',serviceIds:[service]};
  await assert.rejects(manage('create_veterinarian',form,ids.professional));
  await manage('create_veterinarian',form);
  const saved = (await directory()).professionals.find(p => p.name === form.name);
  assert.equal(saved.hasAccount,false);
  assert.equal(saved.active,true);
  assert.deepEqual(saved.serviceIds,[service]);
  const [row] = await query('select profile_id from professionals where id=$1',[saved.id]);
  assert.equal(row.profile_id,null);
  assert.equal((await query('select count(*)::int as n from auth.users'))[0].n,authBefore);
  const tomorrow = (await query("select to_char((now() at time zone 'America/Bogota')::date + 1,'YYYY-MM-DD') as day"))[0].day;
  const auto = await query(`select id, status, to_char(starts_at at time zone 'America/Bogota','YYYY-MM-DD') as day,
      to_char(starts_at at time zone 'America/Bogota','HH24:MI') as start,
      to_char(ends_at at time zone 'America/Bogota','HH24:MI') as finish
      from availability_slots where professional_id=$1 order by starts_at`, [saved.id]);
  assert.deepEqual(auto.map(s=>[s.day,s.start,s.finish,s.status]),[
    [tomorrow,'08:00','10:00','available'], [tomorrow,'10:00','12:00','available'],
    [tomorrow,'14:00','16:00','available'], [tomorrow,'16:00','18:00','available'],
  ]);
  const windows = await acting(ids.coordinator,'select * from huellas_available_windows($1,$2)', ['Consulta general','Sector Norte']);
  assert.ok(windows.rows.some(w=>String(w.date).includes(tomorrow) && w.window==='08:00–10:00'));
  const candidate = {professionalId:saved.id,sectorId:sector,startsAt:'2099-06-01T14:00:00-05:00',endsAt:'2099-06-01T15:00:00-05:00'};
  await manage('create_slot',candidate);
  const [extra] = await query('select id from availability_slots where professional_id=$1 and starts_at=$2',[saved.id,candidate.startsAt]);
  await manage('update_slot',{...candidate,id:extra.id,endsAt:'2099-06-01T16:00:00-05:00'});
  const [changed] = await query("select to_char(ends_at at time zone 'America/Bogota','HH24:MI') as finish from availability_slots where id=$1",[extra.id]);
  assert.equal(changed.finish,'16:00');
  await assert.rejects(manage('update_slot',{...candidate,id:extra.id,startsAt:tomorrow+'T08:00:00-05:00',endsAt:tomorrow+'T10:00:00-05:00'}));
  await manage('cancel_slot',{id:extra.id});
  assert.equal((await query('select status from availability_slots where id=$1',[extra.id]))[0].status,'cancelled');
  const {rows:[request]} = await acting(ids.coordinator,`select * from create_service_request(
      'Tutora sintética','99900011112222','0000000000','Paciente QA','dog','Criollo','male',
      'Consulta general','Dirección sintética','Sector Norte',$1,$2)`, [tomorrow+'T08:00:00-05:00',tomorrow+'T10:00:00-05:00']);
  const options = await acting(ids.coordinator,'select * from huellas_slot_options($1)',[request.request_id]);
  assert.ok(options.rows.some(o=>o.slot_id===auto[0].id && o.professional_id===saved.id));
  await acting(ids.coordinator,'select huellas_reserve_slot($1,$2)',[request.request_id,auto[0].id]);
  await assert.rejects(manage('cancel_slot',{id:auto[0].id}));
  await assert.rejects(manage('update_slot',{...candidate,id:auto[0].id}));
  const [assignment] = await query('select id from assignments where request_id=$1',[request.request_id]);
  await assert.rejects(acting(ids.professional,'select respond_to_assignment($1,true)',[assignment.id]));
  await acting(ids.coordinator,'select respond_to_assignment($1,true)',[assignment.id]);
  await acting(ids.coordinator,'select confirm_service_request($1)',[request.request_id]);
  const {rows:[agenda]} = await acting(ids.coordinator,'select * from huellas_agenda where request_id=$1',[request.request_id]);
  assert.equal(agenda.estado,'confirmada');
  assert.equal(agenda.profesional,form.name);
  assert.equal(agenda.professional_has_account,false);
});
