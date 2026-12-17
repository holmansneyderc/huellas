import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { asUser, createDatabase, createFixtures } from './database.mjs';

const origin = 'https://huellas.test';
const api = 'https://supabase.test';
const fakePassword = 'solo-pruebas';
async function assets(connected) {
  const result = await build({ logLevel:'error', configLoader:'native', envDir:false, define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(connected ? api : ''),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(connected ? 'qa-public' : ''),
  }, build:{ write:false }});
  return new Map(result.output.map(file => ['/' + file.fileName, file.type === 'chunk' ? file.code : file.source]));
}

const rpcNames = new Set(['create_service_request','huellas_slot_options','huellas_reserve_slot','respond_to_assignment','confirm_service_request','huellas_intake_catalog','huellas_manage','huellas_management','huellas_claim_invitation']);
// Only Auth and PostgREST transport are simulated. Views, RPCs, triggers and RLS run on PostgreSQL.
async function handleApi(request, db, users) {
  const url = new URL(request.url());
  const path = url.pathname;
  const payload = request.postDataJSON() ?? {};
  const userId = request.headers().authorization?.replace('Bearer ', '');
  if (path === '/auth/v1/token') {
    const id = users[payload.email?.split('@')[0]];
    if (!id || payload.password !== fakePassword) return [400,{message:'Credenciales inválidas'}];
    return [200,{access_token:id,refresh_token:'test-refresh',user:{id,email:payload.email},expires_in:3600}];
  }
  if (path === '/auth/v1/logout') return [200,{}];
  if (!Object.values(users).includes(userId)) return [401,{message:'Se necesita sesión'}];
  const body = await asUser(db,userId,async tx => {
    if (path === '/rest/v1/profiles') return (await tx.query('select role,active from profiles where id=$1',[url.searchParams.get('id').slice(3)])).rows;
    if (path === '/rest/v1/professionals') return (await tx.query('select id from professionals where active and profile_id=$1',[url.searchParams.get('profile_id').slice(3)])).rows;
    if (path === '/rest/v1/huellas_agenda') {
      const limit = Number(url.searchParams.get('limit') || 1000);
      const cursor = url.searchParams.get('request_number')?.slice(3) || '9223372036854775807';
      return (await tx.query('select * from huellas_agenda where request_number<$1 order by request_number desc limit $2',[cursor,limit])).rows.map(row => ({...row,visit_date: row.visit_date instanceof Date ? row.visit_date.toISOString().slice(0,10) : row.visit_date}));
    }
    const name = path.split('/').pop();
    if (!path.startsWith('/rest/v1/rpc/') || !rpcNames.has(name)) throw new Error('Endpoint desconocido: ' + path);
    const keys = Object.keys(payload);
    assert.ok(keys.every(key => /^p_[a-z_]+$/.test(key)));
    const args = keys.map((key,index) => `${key} => $${index+1}`).join(',');
    const result = await tx.query(`select * from ${name}(${args})`, keys.map(key => payload[key]));
    if (['huellas_intake_catalog','huellas_management','huellas_claim_invitation'].includes(name)) return result.rows[0][name];
    return request.headers().accept === 'application/vnd.pgrst.object+json' ? result.rows[0] : result.rows;
  });
  return [200,body];
}
async function launch(t) {
  const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const executablePath = process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined);
  const browser = await chromium.launch({executablePath, channel: executablePath ? undefined : 'chrome', headless:true});
  t.after(() => browser.close());
  return browser;
}
async function newPage(browser, files, backend, mobile = false) {
  const context = await browser.newContext({viewport:mobile ? {width:390,height:844} : {width:1440,height:1000}, timezoneId:'Asia/Tokyo'});
  await context.route('**/*',async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === api && backend) {
      let status, data;
      try { [status,data] = await backend(request); }
      catch (error) { status = 400; data = {message:error.message}; }
      return route.fulfill({status,json:data,headers:{'access-control-allow-origin':'*'}});
    }
    if (url.origin !== origin) return route.abort();
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const contents = files.get(path);
    if (!contents) return route.fulfill({status:404,body:''});
    const contentType = path.endsWith('html') ? 'text/html' : path.endsWith('css') ? 'text/css' : 'text/javascript';
    return route.fulfill({contentType,body:typeof contents === 'string' ? contents : Buffer.from(contents)});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.addInitScript(() => { localStorage.setItem('huella_en_casa_state_v1','datos antiguos de QA'); });
  await page.goto(origin);
  return page;
}
const button = (page, name) => page.getByRole('button',{name}).first();
async function login(page, role) {
  await page.getByLabel('Correo').fill(role + '@test.invalid');
  await page.getByLabel('Contraseña').fill(fakePassword);
  await button(page,'Iniciar sesión').click();
}
async function fillRequest(page) {
  await page.getByLabel('Nombre del tutor').fill('Tutora Sintética');
  await page.getByLabel('Cédula del tutor').fill('12345678');
  await page.locator('input[type=tel]').fill('3000000000');
  await page.getByLabel('Nombre de la mascota').fill('NevadaQA');
  await page.getByLabel('Especie y raza').selectOption('Perro · Criollo');
  await page.getByRole('combobox',{name:/^Servicio/}).selectOption('Consulta general');
  await page.getByLabel('Fecha tentativa').fill('2099-08-12');
  await page.getByLabel('Dirección de domicilio').fill('Casa QA');
  await page.getByRole('combobox',{name:/^Sector/}).selectOption('Sector Norte');
  await page.getByRole('combobox',{name:/^Franja tentativa/}).selectOption('14:00–16:00');
}

test('Chrome: coordinación registra y reserva; profesional acepta desde otro dispositivo; coordinación confirma', async t => {
  const db = await createDatabase();
  t.after(() => db.close());
  const users = await createFixtures(db);
  const browser = await launch(t);
  const files = await assets(true);
  let droppedSave = false;
  const backend = async req => {
    const response = await handleApi(req,db,users);
    if (!droppedSave && req.url().endsWith('/rpc/create_service_request') && response[0] === 200) {
      droppedSave = true;
      return [503,{message:'Respuesta interrumpida después del guardado'}];
    }
    return response;
  };
  const coordinator = await newPage(browser,files,backend);
  await login(coordinator,'inactive');
  await coordinator.getByRole('alert').waitFor();
  await button(coordinator,'Cerrar sesión').click();
  await login(coordinator,'coordinator');
  await button(coordinator,'Nueva solicitud').click();
  await button(coordinator,'Guardar y asignar profesional').click();
  assert.equal(await coordinator.locator('#solicitud-form').evaluate(el => el.checkValidity()),false);
  await fillRequest(coordinator);
  await button(coordinator,'Guardar y asignar profesional').click();
  await coordinator.getByText('Respuesta interrumpida después del guardado').waitFor();
  await button(coordinator,'Guardar y asignar profesional').click();
  await button(coordinator,'Reservar cupo 14:00').click();
  const professional = await newPage(browser,files,backend,true);
  await login(professional,'professional');
  await button(professional,'Aceptar visita').waitFor();
  const viewport = await professional.evaluate(() => ({width:innerWidth, content:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > innerWidth+1).map(el => [el.tagName,el.textContent.trim().slice(0,32),Math.round(el.getBoundingClientRect().right)]).slice(0,22)}));
  assert.ok(viewport.content <= viewport.width, `La vista profesional mide ${viewport.content}px para ${viewport.width}px disponibles: ${JSON.stringify(viewport.overflow)}`);
  await button(professional,'Aceptar visita').click();
  await coordinator.reload();
  assert.equal(await coordinator.evaluate(() => localStorage.getItem('huella_en_casa_state_v1')),null);
  await coordinator.locator('#case-search-input').fill('Nevad');
  await coordinator.getByRole('heading',{name:/NevadaQA/}).first().waitFor();
  await coordinator.locator('#case-search-input').fill('12.345.678');
  await coordinator.getByRole('heading',{name:/NevadaQA/}).first().waitFor();
  await button(coordinator,/Ver caso/i).first().click();
  await button(coordinator,'Registrar confirmación al tutor').click();
  await coordinator.locator('span').getByText('Cita confirmada',{exact:true}).first().waitFor();
  assert.deepEqual((await db.query('select status from service_requests')).rows,[{status:'confirmada'}]);
  await button(coordinator,'Cerrar sesión').click();
  await coordinator.getByLabel('Correo').waitFor();
  assert.equal(await coordinator.getByText('NevadaQA').count(),0);
  const storage = await coordinator.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!storage.includes('12345678') && !storage.includes('Tutora Sintética'));
});

test('Chrome: sin configuración no presenta solicitudes ni permite registrar', async t => {
  const browser = await launch(t);
  const page = await newPage(browser, await assets(false), null);
  await page.getByText(/VITE_SUPABASE_URL/).first().waitFor();
  assert.equal(await page.locator('#case-search-input').count(), 0);
  assert.equal(await button(page, 'Nueva solicitud').count(), 0);
});

test('Chrome: distingue la agenda vacía de un fallo de lectura en Supabase', async t => {
  const db = await createDatabase();
  t.after(() => db.close());
  const users = await createFixtures(db);
  const browser = await launch(t);
  let unavailable = false;
  const page = await newPage(browser, await assets(true), req => {
    if (unavailable && new URL(req.url()).pathname === '/rest/v1/huellas_agenda') {
      return [503, {message:'Agenda temporalmente inaccesible'}];
    }
    return handleApi(req, db, users);
  });
  await login(page, 'coordinator');
  await page.getByText('No hay visitas que coincidan con los filtros seleccionados.').waitFor();
  assert.equal(await page.getByRole('button',{name:'Ver caso',exact:true}).count(), 0);
  unavailable = true;
  await page.reload();
  await page.getByRole('alert').filter({hasText:'Agenda temporalmente inaccesible'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Ver caso',exact:true}).count(), 0);
});
