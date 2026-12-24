/** SOP-1c: el alta termina cuando el propietario cambia su contraseña; desde ahí soporte solo lo recupera. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi, Respuesta } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const TEMPORAL = 'temporal-de-soporte';
const PROPIA = 'la-que-solo-yo-conozco';
const AVISO = 'core.aviso_de_contrasena';
const SOLO_RECUPERA = 'soporte_solo_recupera_al_propietario';

let cuentaId: string;
let empresaId: string;
let propietario: ClienteApi;
let propietarioId: string;
let rolId: string;
let empleado: string;
let duenaDelAlta: string;

function esperarError(respuesta: Respuesta, estado: number, codigo: string): void {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  expect(respuesta.cuerpo.error.codigo).toBe(codigo);
}

const altaDe = (nombre: string, datos: Record<string, unknown>) =>
  entorno.soporte.post('/api/plataforma/cuentas', {
    nombreCuenta: nombre,
    empresa: { nombre: `Empresa de ${nombre}` },
    propietarioEsElDueno: false,
    propietario: { nombres: 'Dueña', apellidos: nombre, contrasena: TEMPORAL, ...datos },
  });

const terminadaEn = async () =>
  (
    await comoPropietario<{ alta_terminada_en: Date | null }>(
      'select alta_terminada_en from core.cuentas where id = $1',
      [cuentaId],
    )
  )[0]!.alta_terminada_en;

const avisos = () =>
  comoPropietario<{ id: string }>('select id from core.correos_salientes where tipo = $1 order by creado_en', [AVISO]);

async function entrar(usuario: string, contrasena: string): Promise<ClienteApi> {
  const cliente = entorno.nuevoCliente();
  await cliente.iniciarSesion(usuario, contrasena);
  await cliente.get('/api/sesion');
  return cliente;
}

async function crearPorSoporte(apellidos: string): Promise<string> {
  const creado = await (
    await soporteEn(entorno, empresaId)
  ).post('/api/usuarios', { nombres: 'Persona', apellidos, contrasena: TEMPORAL, empresaIds: [empresaId] });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

async function nombrarDueno(usuarioId: string): Promise<void> {
  const ruta = `/api/plataforma/cuentas/${cuentaId}/empresas/${empresaId}/duenos`;
  const nombrado = await entorno.soporte.post(ruta, { usuarioId, motivo: 'Representante legal.' });
  expect(nombrado.estado, JSON.stringify(nombrado.cuerpo)).toBe(201);
}

const ponerContrasena = async (usuarioId: string, motivo?: string) =>
  (await soporteEn(entorno, empresaId)).put(`/api/usuarios/${usuarioId}/contrasena`, {
    contrasena: TEMPORAL,
    motivo,
  });

beforeAll(async () => {
  const alta = await altaDe('Recuperable', { usuario: 'duenarecuperable', correo: 'duena@ejemplo.com' });
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  cuentaId = alta.cuerpo.cuenta.id;
  empresaId = alta.cuerpo.empresa.id;
  propietarioId = alta.cuerpo.propietario.id;
});

describe('durante el alta', () => {
  it('soporte crea usuarios, que nacen con la contraseña pendiente de cambiar', async () => {
    empleado = await crearPorSoporte('Empleada');
    duenaDelAlta = await crearPorSoporte('Representante');
    await nombrarDueno(duenaDelAlta);
    const rol = await entorno.soporte.post('/api/roles', { nombre: 'Del alta', permisos: ['usuarios.ver'] });
    rolId = rol.cuerpo.id;

    const [fila] = await comoPropietario<{ debe: boolean }>(
      'select debe_cambiar_contrasena as debe from core.usuarios where id = $1',
      [empleado],
    );

    expect(rol.estado).toBe(201);
    expect(fila!.debe).toBe(true);
    expect(await terminadaEn()).toBeNull();
  });

  it('el propietario no usa la aplicación hasta poner una contraseña distinta, y con eso termina el alta', async () => {
    propietario = await entrar('duenarecuperable', TEMPORAL);
    esperarError(await propietario.get('/api/usuarios'), 403, 'debe_cambiar_la_contrasena');
    expect((await propietario.get('/api/sesion')).cuerpo.usuario.debeCambiarContrasena).toBe(true);
    const cambiar = (contrasena: string) =>
      propietario.put('/api/sesion/contrasena', { contrasena, contrasenaActual: TEMPORAL });

    esperarError(await cambiar(TEMPORAL), 400, 'contrasena_repetida');
    expect((await cambiar(PROPIA)).estado).toBe(204);

    propietario = await entrar('duenarecuperable', PROPIA);
    expect((await propietario.get('/api/usuarios')).estado).toBe(200);
    expect(await terminadaEn()).not.toBeNull();
    expect(await avisos()).toHaveLength(1);
  });
});

describe('después del alta', () => {
  it('soporte no crea ni edita usuarios, ni da permisos, ni toca los roles', async () => {
    const soporte = await soporteEn(entorno, empresaId);
    const nuevo = { nombres: 'Otra', apellidos: 'Puerta', contrasena: TEMPORAL, empresaIds: [empresaId] };
    const intentos = [
      () => soporte.post('/api/usuarios', nuevo),
      () => soporte.patch(`/api/usuarios/${propietarioId}`, { correo: 'soporte@ejemplo.com' }),
      () => soporte.put(`/api/usuarios/${empleado}/permisos`, { rolIds: [rolId], permisos: [] }),
      () => soporte.post('/api/roles', { nombre: 'Para soporte', permisos: [] }),
      () => soporte.put(`/api/roles/${rolId}`, { nombre: 'Del alta', permisos: ['usuarios.crear'] }),
      () => soporte.delete(`/api/roles/${rolId}`),
    ];

    for (const intento of intentos) esperarError(await intento(), 403, SOLO_RECUPERA);
    esperarError(await ponerContrasena(empleado, 'La olvidó.'), 403, SOLO_RECUPERA);
  });

  it('recupera al propietario con motivo, aviso y cambio obligatorio, sin reabrir el alta', async () => {
    const antes = await terminadaEn();
    esperarError(await ponerContrasena(propietarioId), 400, 'falta_el_motivo_del_restablecimiento');

    expect((await ponerContrasena(propietarioId, 'Olvidó la contraseña.')).estado).toBe(204);

    const recuperado = await entrar('duenarecuperable', TEMPORAL);
    esperarError(await recuperado.get('/api/usuarios'), 403, 'debe_cambiar_la_contrasena');
    expect(await terminadaEn()).toEqual(antes);
    expect(await avisos()).toHaveLength(2);
    const [entrada] = await comoPropietario<{ anterior: Record<string, unknown>; motivo: string }>(
      `select anterior, motivo from core.auditoria where registro_id = $1 order by creado_en desc limit 1`,
      [propietarioId],
    );
    expect(entrada).toMatchObject({
      anterior: { recuperacion: true, avisadoPorCorreo: true },
      motivo: 'Olvidó la contraseña.',
    });
  });

  it('el aviso no lo puede cancelar soporte', async () => {
    const [, recuperacion] = await avisos();
    const soporte = await soporteEn(entorno, empresaId);

    const cancelado = await soporte.post(`/api/correos/${recuperacion!.id}/cancelar`, { motivo: 'Que no salga.' });

    esperarError(cancelado, 403, 'superacceso_no_opera');
  });

  it('no recupera a un dueño, se le haya nombrado durante el alta o después', async () => {
    await nombrarDueno(empleado);

    esperarError(await ponerContrasena(empleado, 'La olvidó.'), 403, SOLO_RECUPERA);
    esperarError(await ponerContrasena(duenaDelAlta, 'La olvidó.'), 403, SOLO_RECUPERA);
  });

  it('el aviso muestra los dueños de cada empresa', async () => {
    propietario = await entrar('duenarecuperable', TEMPORAL);
    await propietario.put('/api/sesion/contrasena', { contrasena: PROPIA, contrasenaActual: TEMPORAL });
    propietario = await entrar('duenarecuperable', PROPIA);

    const { personas } = (await propietario.get('/api/sesion/avisos')).cuerpo;

    expect(personas.duenos).toHaveLength(2);
    expect(personas.duenos[0].empresa).toBe('Empresa de Recuperable');
  });

  it('a ese dueño sí lo restablece la empresa: con acceso total, motivo y cambio obligatorio', async () => {
    const restablecer = (motivo?: string) =>
      propietario.put(`/api/usuarios/${empleado}/contrasena`, { contrasena: TEMPORAL, motivo });

    esperarError(await restablecer(), 400, 'falta_el_motivo_del_restablecimiento');
    expect((await restablecer('La olvidó.')).estado).toBe(204);

    const [fila] = await comoPropietario<{ debe: boolean; anterior: Record<string, unknown> }>(
      `select u.debe_cambiar_contrasena as debe, a.anterior from core.usuarios u
         join core.auditoria a on a.registro_id::text = u.id::text
        where u.id = $1 order by a.creado_en desc limit 1`,
      [empleado],
    );
    expect(fila).toMatchObject({ debe: true, anterior: { deDuenoPorLaEmpresa: true, porSiMismo: false } });
  });

  it('la base no deja reabrir el alta, ni siquiera a su dueño', async () => {
    await expect(
      comoPropietario('update core.cuentas set alta_terminada_en = null where id = $1', [cuentaId]),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
