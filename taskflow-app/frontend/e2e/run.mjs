// Pruebas de extremo a extremo: navegador real (Chromium) contra la interfaz React y la API (servidor de desarrollo).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORT = 8099, BASE = `http://localhost:${PORT}`;
const srv = spawn(process.execPath, ['dev/mock-server.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const api = async (m, p, body, tok) => { const r = await fetch(BASE + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: body && JSON.stringify(body) }); return { status: r.status, data: r.status === 204 ? null : await r.json().catch(() => null) }; };
const login = async (c, k) => (await api('POST', '/api/auth/login', { correo: c, clave: k })).data.token;

const browser = await chromium.launch();
const resultados = [];
async function caso(nombre, fn) {
  await api('POST', '/api/test/reset');
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 } }); const page = await ctx.newPage();
  try { await fn(page); resultados.push([nombre, true]); console.log('  ok  ', nombre); }
  catch (e) { resultados.push([nombre, false]); console.log('  FALLA', nombre, '\n       ', e.message.split('\n')[0]); }
  await ctx.close();
}
async function entrar(page, correo, clave) {
  await page.goto(BASE); await page.getByLabel('Correo electrónico').fill(correo); await page.getByLabel('Contraseña').fill(clave);
  await page.getByRole('button', { name: 'Iniciar sesión' }).last().click(); await page.getByRole('navigation').waitFor();
}
const abrirP1 = async (page) => { await page.getByRole('button', { name: 'Proyectos', exact: true }).click(); await page.getByText('Sistema Web Universidad').first().click(); await page.getByText('Tablero de tareas').waitFor(); };

await caso('E2E-01 inicio de sesión con clave incorrecta muestra error y no entra', async (page) => {
  await page.goto(BASE); await page.getByLabel('Correo electrónico').fill('admin@gmail.com'); await page.getByLabel('Contraseña').fill('mala');
  await page.getByRole('button', { name: 'Iniciar sesión' }).last().click();
  await page.getByRole('alert').waitFor(); assert.match(await page.getByRole('alert').innerText(), /incorrectos/);
});
await caso('E2E-02 registro con contraseña de 5 caracteres es rechazado (RN-08)', async (page) => {
  await page.goto(BASE); await page.getByRole('tab', { name: 'Registrarse' }).click();
  await page.getByLabel('Nombre').fill('Ana'); await page.getByLabel('Correo electrónico').fill('ana@x.co'); await page.getByLabel('Contraseña').fill('12345');
  await page.getByRole('button', { name: 'Crear cuenta' }).click(); await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').innerText(), /6 caracteres/);
});
await caso('E2E-03 el panel muestra 2 proyectos y 6 tareas del usuario', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await page.getByText('Sistema Web Universidad').waitFor();
  assert.equal(await page.getByText('Proyectos totales').locator('..').getByText(/^\d+$/).innerText(), '2');
  assert.equal(await page.getByText('Tareas totales').locator('..').getByText(/^\d+$/).innerText(), '6');
});
await caso('E2E-04 el tablero reparte las tareas por estado (2 pendientes, 1 en progreso, 1 completada)', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  for (const [col, n] of [['Pendiente', 2], ['En progreso', 1], ['Completado', 1]]) assert.equal(await page.getByRole('region', { name: col }).getByTestId('tarea').count(), n, col);
});
await caso('E2E-05 RN-02: quien no es el asignado ve el cambio de estado deshabilitado', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  assert.equal(await page.getByLabel('Estado de Implementar base de datos').isDisabled(), true);   // asignada a Ronald
  assert.equal(await page.getByLabel('Estado de Pruebas de usabilidad').isDisabled(), false);       // asignada al admin
});
await caso('E2E-06 RN-02: la API rechaza con 403 el cambio hecho por un no asignado (acceso directo)', async () => {
  const tok = await login('admin@gmail.com', 'admin123');
  const r = await api('PATCH', '/api/tareas/t2/estado', { estado: 'COMPLETADA', version: 0 }, tok);
  assert.equal(r.status, 403); assert.match(r.data.error, /asignado/);
  assert.equal((await api('GET', '/api/tareas', null, tok)).data.find((t) => t.id === 't2').estado, 'EN_PROCESO');
});
await caso('E2E-07 el asignado completa su tarea y el avance del proyecto sube de 25 % a 50 %', async (page) => {
  await entrar(page, 'ronald@unipamplona.edu.co', '1234'); await abrirP1(page);
  await page.getByText('25% completado').waitFor();
  await page.getByLabel('Estado de Implementar base de datos').selectOption('COMPLETADA');
  await page.getByText('50% completado').waitFor();
  assert.equal(await page.getByRole('region', { name: 'Completado' }).getByTestId('tarea').count(), 2);
});
await caso('E2E-08 RN-05: el cambio de estado notifica al creador del proyecto', async (page) => {
  const tok = await login('ronald@unipamplona.edu.co', '1234');
  assert.equal((await api('PATCH', '/api/tareas/t2/estado', { estado: 'COMPLETADA', version: 0 }, tok)).status, 200);
  await entrar(page, 'admin@gmail.com', 'admin123');
  assert.equal(await page.getByTestId('badge-notifs').innerText(), '2');       // bienvenida + cambio de estado
  await page.getByRole('button', { name: 'Notificaciones' }).click();
  await page.getByRole('region', { name: 'Lista de notificaciones' }).getByText(/cambió "Implementar base de datos" a completada/).waitFor();
});
await caso('E2E-09 concurrencia: una escritura con versión obsoleta devuelve 409', async () => {
  const tok = await login('ronald@unipamplona.edu.co', '1234');
  assert.equal((await api('PATCH', '/api/tareas/t2/estado', { estado: 'COMPLETADA', version: 0 }, tok)).status, 200);
  const r = await api('PATCH', '/api/tareas/t2/estado', { estado: 'PENDIENTE', version: 0 }, tok);
  assert.equal(r.status, 409);
});
await caso('E2E-10 repetir el mismo estado no vuelve a notificar (contrato idempotente)', async () => {
  const tok = await login('ronald@unipamplona.edu.co', '1234'), adm = await login('admin@gmail.com', 'admin123');
  await api('PATCH', '/api/tareas/t2/estado', { estado: 'COMPLETADA', version: 0 }, tok);
  const antes = (await api('GET', '/api/notificaciones', null, adm)).data.length;
  const r = await api('PATCH', '/api/tareas/t2/estado', { estado: 'COMPLETADA', version: 1 }, tok);
  assert.equal(r.status, 200); assert.equal((await api('GET', '/api/notificaciones', null, adm)).data.length, antes);
});
await caso('E2E-11 RN-01: asignar una tarea a quien no es miembro devuelve 400', async () => {
  const tok = await login('admin@gmail.com', 'admin123');
  const r = await api('POST', '/api/proyectos/p2/tareas', { titulo: 'X', asignadoId: 'u2' }, tok);   // Ronald no está en p2
  assert.equal(r.status, 400);
});
await caso('E2E-12 RN-04: no se elimina un proyecto con tareas sin completar (409)', async () => {
  const tok = await login('admin@gmail.com', 'admin123');
  assert.equal((await api('DELETE', '/api/proyectos/p1', null, tok)).status, 409);
});
await caso('E2E-13 sin token la API responde 401', async () => { assert.equal((await api('GET', '/api/proyectos')).status, 401); });
await caso('E2E-14 el creador crea una tarea asignada desde la interfaz y aparece en Pendiente', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.getByRole('button', { name: 'Nueva tarea' }).click();
  await page.getByLabel('Título').fill('Redactar manual'); await page.getByLabel('Asignar a').selectOption('u3');
  await page.getByRole('button', { name: 'Crear tarea' }).click();
  await page.getByRole('region', { name: 'Pendiente' }).getByText('Redactar manual').waitFor();
});
await caso('E2E-15 XSS: un título con HTML malicioso se muestra como texto y no ejecuta código', async (page) => {
  const malicioso = '<img src=x onerror="window.__xss=1">';
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.getByRole('button', { name: 'Nueva tarea' }).click();
  await page.getByLabel('Título').fill(malicioso);
  await page.getByRole('button', { name: 'Crear tarea' }).click();
  await page.getByRole('region', { name: 'Pendiente' }).getByText(malicioso, { exact: true }).waitFor();   // visible como texto literal
  await page.waitForTimeout(500);                                                                         // margen para que un onerror se ejecutara
  assert.equal(await page.evaluate(() => window.__xss), undefined, 'se ejecutó el código del título');
  assert.equal(await page.locator('img[src="x"]').count(), 0, 'el título se interpretó como HTML');
});

await caso('E2E-16 API dormida: el registro responde 500 tras crear la cuenta y la interfaz entra sin pedir repetirlo', async (page) => {
  await api('POST', '/api/test/frio');
  await page.goto(BASE); await page.getByRole('tab', { name: 'Registrarse' }).click();
  await page.getByLabel('Nombre').fill('Nueva Persona'); await page.getByLabel('Correo electrónico').fill('nueva@x.co'); await page.getByLabel('Contraseña').fill('clave123');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await page.getByRole('navigation').waitFor();   // entró con la cuenta creada en el primer intento
});
await caso('E2E-17 un correo ya registrado con otra contraseña informa «ya registrado» sin entrar', async (page) => {
  await page.goto(BASE); await page.getByRole('tab', { name: 'Registrarse' }).click();
  await page.getByLabel('Nombre').fill('Otra'); await page.getByLabel('Correo electrónico').fill('admin@gmail.com'); await page.getByLabel('Contraseña').fill('otraclave1');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await page.getByRole('alert').waitFor(); assert.match(await page.getByRole('alert').innerText(), /ya está registrado/);
  assert.equal(await page.getByRole('navigation').count(), 0, 'no debe entrar con una contraseña ajena');
});

await caso('E2E-18 título de 256 caracteres: la interfaz muestra un error recuperable, conserva el formulario y con 255 crea la tarea', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.getByRole('button', { name: 'Nueva tarea' }).click();
  await page.getByLabel('Título').fill('a'.repeat(256));
  await page.getByRole('button', { name: 'Crear tarea' }).click();
  await page.getByRole('status').waitFor(); assert.match(await page.getByRole('status').innerText(), /máximo 255/);
  assert.equal((await page.getByLabel('Título').inputValue()).length, 256, 'el formulario debe seguir abierto con lo escrito');
  await page.getByLabel('Título').fill('b'.repeat(255));
  await page.getByRole('button', { name: 'Crear tarea' }).click();
  await page.getByRole('region', { name: 'Pendiente' }).getByText('b'.repeat(255)).waitFor();
});

/* ---------- TaskFlow Pro (10-dic-2026) ---------- */
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5f5e4f50000000049454e44ae426082', 'hex');
const abrirTarea = async (page, titulo) => { await page.getByRole('button', { name: titulo, exact: true }).click(); await page.getByRole('dialog').waitFor(); };

await caso('E2E-19 eliminar una tarea pide confirmación: Cancelar la conserva y Eliminar la borra', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.getByRole('button', { name: 'Eliminar Pruebas de usabilidad' }).click();
  await page.getByRole('alertdialog').waitFor();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  assert.equal(await page.getByRole('region', { name: 'Pendiente' }).getByTestId('tarea').count(), 2, 'cancelar no borra');
  await page.getByRole('button', { name: 'Eliminar Pruebas de usabilidad' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar tarea' }).click();
  await page.getByRole('status').filter({ hasText: 'Tarea eliminada' }).waitFor();
  assert.equal(await page.getByRole('region', { name: 'Pendiente' }).getByTestId('tarea').count(), 1);
});
await caso('E2E-20 el creador edita una tarea desde el panel de detalle; una edición con versión vieja devuelve 409', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await abrirTarea(page, 'Pruebas de usabilidad');
  await page.getByRole('dialog').getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Título').fill('Pruebas con usuarios reales');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.getByRole('status').filter({ hasText: 'Tarea actualizada' }).waitFor();
  await page.getByRole('dialog').getByRole('heading', { name: 'Pruebas con usuarios reales' }).waitFor();
  const tok = await login('admin@gmail.com', 'admin123');
  assert.equal((await api('PUT', '/api/tareas/t4', { titulo: 'Vieja', version: 0 }, tok)).status, 409);
});
await caso('E2E-21 comentarios: se publican en el panel y avisan a la persona asignada', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await abrirTarea(page, 'Desarrollar módulo de proyectos');                      // asignada a Ronald
  await page.getByLabel('Escribe un comentario').fill('¿Cómo vas con el CRUD?');
  await page.getByRole('button', { name: 'Comentar' }).click();
  await page.getByTestId('comentario').filter({ hasText: '¿Cómo vas con el CRUD?' }).waitFor();
  const tok = await login('ronald@unipamplona.edu.co', '1234');
  assert.ok((await api('GET', '/api/notificaciones', null, tok)).data.some((n) => /comentó en "Desarrollar módulo de proyectos"/.test(n.mensaje)));
});
await caso('E2E-22 adjuntos: se sube una imagen, se lista y se rechaza un archivo no permitido', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await abrirTarea(page, 'Pruebas de usabilidad');
  await page.getByLabel('Adjuntar archivo').setInputFiles({ name: 'captura.png', mimeType: 'image/png', buffer: PNG });
  await page.getByTestId('adjunto').filter({ hasText: 'captura.png' }).waitFor();
  await page.getByLabel('Adjuntar archivo').setInputFiles({ name: 'virus.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ fake') });
  await page.getByRole('status').filter({ hasText: 'Tipo de archivo no permitido' }).waitFor();
  // Bytes de PNG con extensión .exe: la extensión manda, como en TipoArchivo del backend.
  await page.getByLabel('Adjuntar archivo').setInputFiles({ name: 'disfrazado.exe', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('status').filter({ hasText: 'Tipo de archivo no permitido' }).waitFor();
  await page.getByLabel('Adjuntar archivo').setInputFiles({ name: 'animacion.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a  ', 'latin1') });
  await page.getByTestId('adjunto').filter({ hasText: 'animacion.gif' }).waitFor();
  assert.equal(await page.getByTestId('adjunto').count(), 2);
});
await caso('E2E-23 búsqueda y filtros en Tareas: buscar «react» deja una sola tarea', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123');
  await page.getByRole('button', { name: 'Tareas', exact: true }).click();
  await page.getByLabel('Buscar tareas').fill('react');
  await page.getByText('1 de 6 tareas').waitFor();
  await page.getByRole('cell', { name: 'Configurar React Native' }).waitFor();
  await page.getByLabel('Buscar tareas').fill('');
  await page.getByLabel('Filtrar por prioridad').selectOption('ALTA');
  await page.getByText('3 de 6 tareas').waitFor();
});
await caso('E2E-24 la URL conserva la vista: recargar el detalle del proyecto no vuelve al inicio', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  assert.match(page.url(), /#\/proyectos\/p1$/);
  await page.reload(); await page.getByText('Tablero de tareas').waitFor();   // sesión y vista restauradas
  await page.goBack(); await page.getByText('Mis proyectos').waitFor();
});
await caso('E2E-25 perfil: cambiar el nombre y la contraseña; luego se entra con la nueva', async (page) => {
  await entrar(page, 'juan@unipamplona.edu.co', '1234');
  await page.getByRole('button', { name: 'Mi perfil' }).first().click();
  await page.getByLabel('Nombre').fill('Juan M. Beltrán'); await page.getByRole('button', { name: 'Guardar perfil' }).click();
  await page.getByRole('status').filter({ hasText: 'Perfil actualizado' }).waitFor();
  await page.getByLabel('Contraseña actual').fill('1234'); await page.getByLabel('Nueva contraseña', { exact: true }).fill('nueva123'); await page.getByLabel('Repite la nueva contraseña').fill('nueva123');
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await page.getByRole('status').filter({ hasText: 'Contraseña cambiada' }).waitFor();
  assert.equal((await api('POST', '/api/auth/login', { correo: 'juan@unipamplona.edu.co', clave: 'nueva123' })).status, 200);
});
await caso('E2E-26 notificaciones: «Marcar todas como leídas» quita el contador', async (page) => {
  const tok = await login('ronald@unipamplona.edu.co', '1234');
  await api('PATCH', '/api/tareas/t2/estado', { estado: 'COMPLETADA', version: 0 }, tok);
  await entrar(page, 'admin@gmail.com', 'admin123');
  assert.equal(await page.getByTestId('badge-notifs').innerText(), '2');
  await page.getByRole('button', { name: 'Notificaciones' }).click();
  await page.getByRole('button', { name: 'Marcar todas como leídas' }).click();
  await page.getByTestId('badge-notifs').waitFor({ state: 'detached' });
});
await caso('E2E-27 límite de intentos: tras 5 claves incorrectas el login responde 429 y la interfaz lo explica', async (page) => {
  for (let i = 0; i < 5; i++) assert.equal((await api('POST', '/api/auth/login', { correo: 'juan@unipamplona.edu.co', clave: 'mala' + i })).status, 401);
  await page.goto(BASE); await page.getByLabel('Correo electrónico').fill('juan@unipamplona.edu.co'); await page.getByLabel('Contraseña').fill('1234');
  await page.getByRole('button', { name: 'Iniciar sesión' }).last().click();
  await page.getByRole('alert').waitFor(); assert.match(await page.getByRole('alert').innerText(), /Demasiados intentos/);
});
await caso('E2E-28 celular (390 px): menú inferior, tareas como tarjetas y sin desplazamiento horizontal', async (page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrar(page, 'admin@gmail.com', 'admin123');
  await page.getByRole('navigation', { name: 'Principal móvil' }).getByRole('button', { name: 'Tareas' }).click();
  await page.getByRole('list', { name: 'Tareas' }).waitFor();
  assert.equal(await page.locator('table').isVisible(), false, 'la tabla no se muestra en celular');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'hay desplazamiento horizontal');
});
await caso('E2E-29 accesibilidad: Escape cierra el panel de tarea y el foco vuelve al botón que lo abrió', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  const boton = page.getByRole('button', { name: 'Pruebas de usabilidad', exact: true });
  await boton.click(); await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal(await boton.evaluate((b) => b === document.activeElement), true, 'el foco no volvió al botón');
});

/* ---------- TaskFlow Plus (11-dic-2026) ---------- */
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

await caso('E2E-30 checklist: añadir y marcar pasos actualiza el progreso del panel y de la tarjeta', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await abrirTarea(page, 'Implementar base de datos');
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Nuevo paso').fill('Revisar índices'); await panel.getByRole('button', { name: 'Añadir', exact: true }).click();
  await panel.getByText('Revisar índices').waitFor();
  await panel.getByLabel('Marcar «Escribir la migración V1»').click();
  await panel.getByText('(2/4)').waitFor();
  await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' });
  const tarjeta = page.locator('[data-testid="tarea"][data-id="t2"]');
  assert.match(await tarjeta.getByTestId('progreso-pasos').innerText(), /2\/4/);
});

await caso('E2E-31 etiquetas: el creador crea una etiqueta, la asigna y el filtro por etiqueta la usa', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.getByRole('button', { name: 'Etiquetas del proyecto' }).click();
  await page.getByLabel('Nueva etiqueta').fill('Diseño'); await page.getByRole('button', { name: 'Crear etiqueta' }).click();
  await page.getByRole('dialog').getByText('Diseño', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await abrirTarea(page, 'Pruebas de usabilidad');
  await page.getByRole('button', { name: 'Añadir etiquetas' }).click();
  await page.getByRole('checkbox', { name: 'Diseño' }).check(); await page.getByRole('button', { name: 'Guardar etiquetas' }).click();
  await page.getByText('Etiquetas actualizadas').waitFor();
  await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByLabel('Filtrar por etiqueta').selectOption({ label: 'Diseño' });
  assert.equal(await page.getByTestId('tarea').count(), 1);
  const r = await api('GET', '/api/proyectos/p1', null, await login('admin@gmail.com', 'admin123'));
  assert.ok(r.data.etiquetas.some((e) => e.nombre === 'Diseño'));
});

await caso('E2E-32 actividad: un cambio de estado aparece en la actividad del proyecto y del inicio', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.getByLabel('Estado de Pruebas de usabilidad').selectOption('EN_PROCESO');
  await page.getByRole('region', { name: 'Actividad del proyecto' }).getByText('Administrador cambió "Pruebas de usabilidad" a en proceso').waitFor();
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
  await page.getByRole('region', { name: 'Actividad reciente' }).getByText('Administrador cambió "Pruebas de usabilidad" a en proceso').waitFor();
});

await caso('E2E-33 tablero: arrastrar una tarea propia a otra columna cambia su estado', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123'); await abrirP1(page);
  await page.locator('[data-testid="tarea"][data-id="t4"]').dragTo(page.locator('section[data-columna="COMPLETADA"]'));
  await page.locator('section[data-columna="COMPLETADA"] [data-testid="tarea"][data-id="t4"]').waitFor();
  const r = await api('GET', '/api/tareas', null, await login('admin@gmail.com', 'admin123'));
  assert.equal(r.data.find((t) => t.id === 't4').estado, 'COMPLETADA');
  assert.equal(await page.locator('[data-testid="tarea"][data-id="t2"]').getAttribute('draggable'), 'false', 'una tarea ajena no se puede arrastrar');
});

await caso('E2E-34 calendario: la tarea con fecha de hoy aparece en el mes y abre su panel', async (page) => {
  const tok = await login('admin@gmail.com', 'admin123');
  await api('POST', '/api/proyectos/p1/tareas', { titulo: 'Entrega del calendario', descripcion: '', prioridad: 'MEDIA', fechaLimite: hoyLocal(), asignadoId: 'u1' }, tok);
  await entrar(page, 'admin@gmail.com', 'admin123');
  await page.getByRole('button', { name: 'Calendario', exact: true }).click();
  await page.getByTestId('cal-tarea').filter({ hasText: 'Entrega del calendario' }).first().click();
  await page.getByRole('dialog').getByRole('heading', { name: 'Entrega del calendario' }).waitFor();
});

await caso('E2E-35 reportes: indicadores reales y exportación CSV con encabezado', async (page) => {
  await entrar(page, 'admin@gmail.com', 'admin123');
  await page.getByRole('button', { name: 'Reportes', exact: true }).click();
  await page.getByText('Completadas por semana').waitFor();
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const d = await descarga; const ruta = await d.path();
  const texto = (await import('node:fs')).readFileSync(ruta, 'utf8');
  assert.match(texto.split('\n')[0], /Proyecto;Título;Estado/);
  assert.equal(texto.trim().split('\n').length, 7, 'encabezado + 6 tareas');
});

await caso('E2E-36 permisos y celular: un miembro no gestiona etiquetas ni pasos ajenos; «Más» abre Reportes', async (page) => {
  const juan = await login('juan@unipamplona.edu.co', '1234');
  assert.equal((await api('POST', '/api/proyectos/p1/etiquetas', { nombre: 'X', color: 'rojo' }, juan)).status, 403);
  assert.equal((await api('POST', '/api/tareas/t2/checklist', { texto: 'x' }, juan)).status, 403);
  assert.equal((await api('PUT', '/api/checklist/k1', { hecho: false }, juan)).status, 403);
  await page.setViewportSize({ width: 390, height: 844 });
  await entrar(page, 'juan@unipamplona.edu.co', '1234');
  await page.getByRole('button', { name: 'Más secciones' }).click();
  await page.getByRole('region', { name: 'Más secciones' }).getByRole('button', { name: 'Reportes' }).click();
  await page.getByText('Completadas por semana').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'hay desplazamiento horizontal');
});

await browser.close(); srv.kill();
const ok = resultados.filter((r) => r[1]).length;
console.log(`\nResultado: ${ok}/${resultados.length} pruebas de extremo a extremo aprobadas`);
process.exit(ok === resultados.length ? 0 : 1);
