import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

const button = (page, name) => page.getByRole('button', { name, exact: true }).first();
const combo = (page, label) => page.getByRole('combobox', { name: new RegExp('^' + label) });

export function runCoordinatorWorkflow(target) {
  const app = new URL(process.env.HUELLAS_QA_APP_URL).origin;
  const api = new URL(process.env.VITE_SUPABASE_URL).origin;
  const publicKey = process.env.VITE_SUPABASE_ANON_KEY;
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(app).hostname));
  if (target === 'huellas-backend') {
    assert.equal(api, 'https://qhuddxxnumcunrhjmyyw.supabase.co');
    assert.equal(app, 'http://127.0.0.1:4180');
  } else {
    assert.ok(['127.0.0.1', 'localhost'].includes(new URL(api).hostname));
  }
  assert.ok(publicKey && process.env.HUELLAS_QA_COORDINATOR && process.env.HUELLAS_QA_PASSWORD);
  test(`${target}: alta directa, horarios, cupos, registro de solicitud, respuesta y llamadas`, {timeout:180000}, async t => {
    const run = process.env.HUELLAS_QA_RUN_ID || randomUUID().slice(0,8);
    assert.match(run, /^[a-f\d]{8,12}$/);
    const name = item => `QA ${item} ${run}`;
    const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    const path = process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined);
    const browser = await chromium.launch({executablePath:path,channel:path ? undefined : 'chrome',headless:true});
    t.after(()=>browser.close());
    const ctx = await browser.newContext({timezoneId:'America/Bogota',viewport:{width:1440,height:960}});
    await ctx.route('**/*',route=>[app,api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(app);
    const click = text => button(page,text).click();
    const select = (label,value) => combo(page,label).selectOption({label:value});
    await page.getByLabel('Correo',{exact:true}).fill(process.env.HUELLAS_QA_COORDINATOR);
    await page.getByLabel('Contraseña',{exact:true}).fill(process.env.HUELLAS_QA_PASSWORD);
    await click('Iniciar sesión');
    await click('Veterinarios y cupos');

    async function rows(table,query) {
      assert.ok(Object.values(query).some(val=>val.startsWith('eq.')),'Falta filtro de datos sintéticos');
      return page.evaluate(async ({api,publicKey,table,query}) => {
        const auth = JSON.parse(sessionStorage.getItem('huellas.auth:'+api));
        const res = await fetch(`${api}/rest/v1/${table}?${new URLSearchParams(query)}`, {headers:{apikey:publicKey,Authorization:'Bearer '+auth.accessToken}});
        if (!res.ok) throw Error(`Error ${res.status} en consulta de prueba de ${table}`);
        return res.json();
      },{api,publicKey,table,query});
    }
    async function save(action,formButton) {
      const result = page.waitForResponse(res=>res.request().method()==='POST' && res.url()===api+'/rest/v1/rpc/huellas_manage' && res.request().postDataJSON()?.p_action===action);
      await click(formButton);
      assert.ok((await result).ok(), 'No se guardó la operación '+action);
    }
    async function addCatalog(tab,table,label,actionName,fields) {
      const item = name(label);
      await click(tab);
      const query = {name:'eq.'+item,select:'id'};
      if (!(await rows(table,query)).length) {
        await fields(item);
        await save(actionName,'Registrar '+label);
      }
      await page.getByLabel('Buscar en el listado').fill(item);
      await page.getByRole('listitem').filter({hasText:item}).waitFor();
      return (await rows(table,query))[0].id;
    }
    const sector = await addCatalog('Sectores','sectors','sector','sector',v=>page.getByLabel('Nombre del sector').fill(v));
    const service = await addCatalog('Servicios','services','servicio','service',async v=>{
      await page.getByLabel('Nombre del servicio').fill(v);
      await page.getByLabel('Duración en minutos').fill('45');
      await page.getByLabel('Requiere ecógrafo portátil').check();
    });
    const equipment = await addCatalog('Equipos','equipment','equipo','equipment',async v=>{
      await page.getByLabel('Nombre del equipo').fill(v);
      await page.getByLabel('Número de serie').fill('QA-'+run);
    });
    await click('Veterinarios');
    const vetName = name('veterinario');
    const vetQuery = {display_name:'eq.'+vetName,select:'id,profile_id,active'};
    if (!(await rows('professionals',vetQuery)).length) {
      await page.getByLabel('Nombre del veterinario').fill(vetName);
      await page.getByLabel(name('servicio'),{exact:true}).check();
      await save('create_veterinarian','Registrar veterinario');
    }
    const [vet] = await rows('professionals',vetQuery);
    assert.ok(vet?.active && vet.profile_id===null, 'El alta debe producir un veterinario activo sin Auth');
    await page.reload();
    await click('Veterinarios y cupos');
    await page.getByLabel('Buscar en el listado').fill(vetName);
    const directoryEntry = page.getByRole('listitem').filter({hasText:vetName});
    await directoryEntry.getByRole('button',{name:'Editar'}).click();
    const equipmentChoice=page.getByRole('checkbox',{name:new RegExp(name('equipo'))});
    if (!(await equipmentChoice.isVisible())) await page.getByText('Datos y equipos opcionales',{exact:true}).click();
    await equipmentChoice.check();
    await save('veterinarian','Guardar cambios');
    const onlyVet = {professional_id:'eq.'+vet.id};
    assert.equal((await rows('professional_services',{...onlyVet,service_id:'eq.'+service,select:'service_id'})).length,1);
    assert.ok((await rows('professional_equipment',{...onlyVet,equipment_id:'eq.'+equipment,select:'equipment_id'})).length);
    const slots=(await rows('availability_slots',{...onlyVet,select:'id,starts_at,ends_at,status',order:'starts_at'}));
    const initial=slots.filter(s=>!s.starts_at.startsWith('2099-'));
    assert.equal(initial.length,4);
    const openedDay = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(initial[0].starts_at));
    const hours = initial.map(s=>new Date(s.starts_at).toLocaleTimeString('en-GB',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit'}));
    assert.deepEqual(hours,['08:00','10:00','14:00','16:00']);
    await click('Cupos');
    await page.getByLabel('Buscar en el listado').fill(vetName);
    assert.ok(await page.getByRole('listitem').filter({hasText:vetName}).count()>=4);
    const extraQuery = {...onlyVet,starts_at:'eq.2099-01-15T19:00:00Z',select:'id,starts_at,ends_at,status,sector_id'};
    if (!(await rows('availability_slots',extraQuery)).length) {
      await select('Profesional',vetName);
      await select('Sector del cupo',name('sector'));
      await page.getByLabel('Fecha del cupo').fill('2099-01-15');
      await page.getByLabel('Hora de inicio').fill('14:00');
      await page.getByLabel('Hora de fin').fill('15:00');
      await save('create_slot','Crear cupo');
    }
    const [extra] = await rows('availability_slots',extraQuery);
    assert.equal(extra.sector_id,sector);
    if (extra.status==='available') {
      const item=page.getByRole('listitem').filter({hasText:vetName}).filter({hasText:'2099'});
      await item.getByRole('button',{name:'Editar'}).click();
      await page.getByLabel('Hora de fin').fill('15:30');
      await save('update_slot','Guardar cambios');
      const [changed]=await rows('availability_slots',extraQuery);
      assert.equal(Date.parse(changed.ends_at),Date.parse('2099-01-15T15:30:00-05:00'));
      await item.getByRole('button',{name:'Cancelar cupo'}).click();
      await item.waitFor({state:'detached'});
    }
    assert.equal((await rows('availability_slots',extraQuery))[0].status,'cancelled');

    const pet = name('mascota');
    const visitQuery = {mascota:'eq.'+pet,select:'request_id,request_number,estado,profesional,professional_has_account'};
    if (!(await rows('huellas_agenda',visitQuery)).length) {
      await click('Nueva solicitud');
      await page.getByLabel('Nombre del tutor').fill(name('tutor'));
      await page.getByLabel('Cédula del tutor').fill('999000'+parseInt(run,16));
      await page.locator('input[type=tel]').fill('0000000000');
      await page.getByLabel('Nombre de la mascota').fill(pet);
      await select('Especie y raza','Perro · Criollo');
      await select('Servicio',name('servicio'));
      await page.getByLabel('Dirección de domicilio').fill('Domicilio sintético de prueba');
      await select('Sector',name('sector'));
      await combo(page,'Usar un horario disponible').selectOption(openedDay+'|08:00–10:00');
      assert.equal(await page.getByLabel('Fecha tentativa').inputValue(),openedDay);
      assert.equal(await combo(page,'Franja tentativa').inputValue(),'08:00–10:00');
      await click('Guardar y asignar profesional');
      await button(page,'Reservar cupo 08:00').waitFor();
    }
    const [visit] = await rows('huellas_agenda',visitQuery);
    const onlyVisit = {request_id:'eq.'+visit.request_id};
    const state = async ()=>(await rows('huellas_agenda',visitQuery))[0].estado;
    async function openCase() {
      await page.reload();
      await page.locator('#case-search-input').fill(pet);
      const result=page.getByRole('region',{name:'Buscar casos'}).getByRole('article').filter({hasText:pet});
      await result.getByRole('button',{name:'Ver caso'}).click();
    }
    const detail=page.getByRole('region',{name:'Buscar casos'});
    async function reserve() {
      await openCase();
      await detail.getByRole('button',{name:'Asignar profesional'}).first().click();
      await click('Reservar cupo 08:00');
      await button(page,'Registrar respuesta').waitFor();
      const [assigned]=await rows('assignments',{...onlyVisit,status:'eq.pending_acceptance',select:'professional_id,slot_id,equipment_id'});
      assert.deepEqual(assigned,{professional_id:vet.id,slot_id:initial[0].id,equipment_id:equipment});
    }
    async function currentHistory() {
      return (await rows('request_status_history',{...onlyVisit,select:'new_status',order:'id'})).map(r=>r.new_status);
    }
    if(await state()==='por_asignar') await reserve();
    if(await state()==='pendiente_aceptacion') {
      await openCase();
      await detail.getByRole('button',{name:'Registrar respuesta'}).first().click();
      if((await currentHistory()).length===2) {
        await click('Rechazar y devolver a bandeja');
        await openCase();
        assert.equal((await rows('availability_slots',{id:'eq.'+initial[0].id,select:'status'}))[0].status,'available');
        await reserve();
        await click('Registrar respuesta');
      }
      await click('Aceptar visita');
      await page.getByText('Respuesta enviada a coordinación.').waitFor();
    }
    if(await state()==='aceptada_profesional') {
      await openCase();
      await detail.getByRole('button',{name:'Registrar confirmación al tutor'}).first().click();
      await detail.getByText('Cita confirmada',{exact:true}).first().waitFor();
    }
    assert.deepEqual(await currentHistory(),['por_asignar','pendiente_aceptacion','por_asignar','pendiente_aceptacion','aceptada_profesional','confirmada']);
    const [confirmed]=await rows('huellas_agenda',visitQuery);
    assert.equal(confirmed.profesional,vetName);
    assert.equal(confirmed.professional_has_account,false);
    await openCase();
    const note=name('llamada de seguimiento');
    const logQuery={...onlyVisit,note:'eq.'+note,select:'outcome,note,recorded_by,recorded_at'};
    if(!(await rows('tutor_calls',logQuery)).length) {
      await page.getByLabel('Resultado de la llamada').selectOption('contactado');
      await page.getByLabel('Nota (opcional)').fill(note);
      await click('Registrar llamada');
      await page.getByRole('listitem').filter({hasText:note}).waitFor();
    }
    await openCase();
    await page.getByRole('listitem').filter({hasText:note}).waitFor();
    const calls=await rows('tutor_calls',logQuery);
    assert.equal(calls.length,1);
    assert.ok(calls[0].outcome==='contactado' && calls[0].recorded_by && Date.parse(calls[0].recorded_at));
    t.diagnostic(`Folio HC-${openedDay.slice(0,4)}-${String(visit.request_number).padStart(4,'0')}. Veterinario: ${vetName}. Paciente: ${pet}.`);
  });
}
