import { fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const CAJAS = '/api/cuentas-por-cobrar/cajas';
const TURNOS = '/api/cuentas-por-cobrar/turnos';
const ACCESOS = `${CAJAS}/accesos`;
const AUTORIZACIONES = '/api/cuentas-por-cobrar/autorizaciones';
const HASH = 'd'.repeat(64);
const P = 'cuentas-por-cobrar';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ana: ClienteApi;
let beto: ClienteApi;
let encargado: ClienteApi;
let asignador: ClienteApi;
let usuarioDeBeto: string;
let usuarioDelAjeno: string;
let usuarioDelEncargado: string;
let idDeAna: string;
let idDeBeto: string;
let idDelEncargado: string;
let cajaDeAna: string;

const sesion = async (cliente: ClienteApi) =>
  (await cliente.get('/api/sesion')).cuerpo.usuario as { id: string; usuario: string };
const caja = (nombre: string) => ({ nombre, localidadId: null, bodegaId: null, activa: true });
const nuevaCaja = async (nombre: string) => (await ana.post(CAJAS, caja(nombre))).cuerpo.id as string;

const pedir = (cambios: Record<string, unknown> = {}, cliente: ClienteApi = ana) =>
  cliente.post(AUTORIZACIONES, {
    cajaId: cajaDeAna,
    accion: 'anular_venta',
    usuario: usuarioDelEncargado,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: '125.50',
    hashDeOperacion: HASH,
    ...cambios,
  });

const filasDeAuditoria = (cajaOId: string) =>
  comoPropietario<{ accion: string; motivo: string | null; anterior: Record<string, unknown>; registro_id: string }>(
    `select accion, motivo, anterior, registro_id from core.auditoria
      where empresa_id = $1 and recurso = 'cuentas-por-cobrar.autorizaciones' and anterior->>'cajaId' = $2
      order by creado_en`,
    [cuenta.empresaId, cajaOId],
  );

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Autorizaciones',
    usuario: 'propietarioautorizaciones',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  await fijar(cuenta.empresaId, 'caja = true'); // encendida «de antes» de que exigiera Bancos
  const cajero = [`${P}.cajas.ver`, `${P}.cajas.crear`, `${P}.turnos.ver`, `${P}.turnos.abrir`];
  const nuevo = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Prueba', permisos });
  ana = await nuevo('Ana', cajero);
  beto = await nuevo('Beto', cajero);
  encargado = await nuevo('Encargado', [`${P}.ventas.anular`, `${P}.ventas.retrofechar`]);
  asignador = await nuevo('Asigna', [`${P}.cajas.asignar`]);
  const ajeno = await nuevo('Ajeno', [`${P}.ventas.anular`]);
  [idDeAna, idDeBeto, idDelEncargado] = (await Promise.all([ana, beto, encargado].map(sesion))).map((u) => u.id) as [
    string,
    string,
    string,
  ];
  usuarioDeBeto = (await sesion(beto)).usuario;
  usuarioDelEncargado = (await sesion(encargado)).usuario;
  usuarioDelAjeno = (await sesion(ajeno)).usuario;
  cajaDeAna = await nuevaCaja('Caja de Ana');
  await asignador.put(`${ACCESOS}/${idDelEncargado}`, { cajaIds: [cajaDeAna] });
});

describe('pedir la autorización de otra persona', () => {
  it('con la credencial del encargado guarda una autorización de un solo uso que vence en 2 minutos, y la audita', async () => {
    const respuesta = await pedir();

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ autorizadaPor: idDelEncargado, autoaprobada: false });
    const [fila] = await comoPropietario<Record<string, unknown>>(
      `select accion, hash_de_operacion, monto, solicitada_por, autorizada_por, autoaprobada, usada_en,
              extract(epoch from expira_en - creado_en) segundos
         from cuentas_por_cobrar.autorizaciones_de_caja where id = $1`,
      [respuesta.cuerpo.autorizacionId],
    );
    expect(fila).toMatchObject({
      accion: 'anular_venta',
      hash_de_operacion: HASH,
      monto: '125.50',
      solicitada_por: idDeAna,
      autorizada_por: idDelEncargado,
      autoaprobada: false,
      usada_en: null,
    });
    expect(Number(fila!.segundos)).toBeGreaterThan(115);
    expect(Number(fila!.segundos)).toBeLessThanOrEqual(120);
    const auditoria = await filasDeAuditoria(cajaDeAna);
    expect(auditoria).toContainEqual(
      expect.objectContaining({ accion: 'autorizar', registro_id: respuesta.cuerpo.autorizacionId }),
    );
  });

  it('no abre sesión: el solicitante sigue siendo Ana', async () => {
    await pedir();

    expect((await sesion(ana)).id).toBe(idDeAna);
  });

  it('exige sesión', async () => {
    const sinSesion = entorno.nuevoCliente();

    expect((await pedir({}, sinSesion)).estado).toBe(401);
  });

  it('una contraseña mala responde credencial_incorrecta, deja rastro del intento y nunca guarda la contraseña', async () => {
    const cajaId = await nuevaCaja('Caja con contraseñas malas');
    await asignador.put(`${ACCESOS}/${idDelEncargado}`, { cajaIds: [cajaDeAna, cajaId] });

    const respuesta = await pedir({ cajaId, contrasena: 'contrasena-equivocada' });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('credencial_incorrecta');
    const auditoria = await filasDeAuditoria(cajaId);
    expect(auditoria).toEqual([
      expect.objectContaining({
        accion: 'autorizar',
        motivo: 'credencial_incorrecta',
        anterior: expect.objectContaining({ resultado: 'rechazada', usuarioEscrito: usuarioDelEncargado }),
      }),
    ]);
    expect(JSON.stringify(auditoria)).not.toContain('contrasena-equivocada');
  });

  it('tras 5 fallos bloquea al usuario en esa caja con 429, aun con la contraseña buena; otra caja sigue libre', async () => {
    const bloqueada = await nuevaCaja('Caja bloqueada');
    const libre = await nuevaCaja('Caja libre');
    await asignador.put(`${ACCESOS}/${idDelEncargado}`, { cajaIds: [cajaDeAna, bloqueada, libre] });

    for (let i = 0; i < 5; i++) await pedir({ cajaId: bloqueada, contrasena: 'mala' });
    const sexta = await pedir({ cajaId: bloqueada });
    const otraCaja = await pedir({ cajaId: libre });

    expect(sexta.estado).toBe(429);
    expect(sexta.cuerpo.error.codigo).toBe('demasiados_intentos_de_credencial');
    expect(otraCaja.estado).toBe(201);
  });

  it('una caja que Ana no ve responde 404 sin probar la credencial', async () => {
    const respuesta = await pedir({}, beto);

    expect(respuesta.estado).toBe(404);
  });

  it('quien autoriza debe tener el permiso de la acción y usar la caja', async () => {
    const sinPermiso = await pedir({ accion: 'retiro' });
    const sinCaja = await pedir({ usuario: usuarioDelAjeno });

    expect(sinPermiso.cuerpo.error.codigo).toBe('autorizador_sin_permiso');
    expect(sinCaja.cuerpo.error.codigo).toBe('autorizador_sin_acceso');
    expect(sinCaja.estado).toBe(422);
  });

  it('retrofechar a un año cerrado lo autoriza quien tiene ventas.retrofechar (SEG-NC3)', async () => {
    const respuesta = await pedir({ accion: 'retrofechar_a_anio_cerrado', monto: null });

    expect(respuesta.cuerpo.error?.codigo).toBeUndefined();
    expect(respuesta.estado).toBe(201);
    const [fila] = await comoPropietario<{ accion: string }>(
      'select accion from cuentas_por_cobrar.autorizaciones_de_caja where id = $1',
      [respuesta.cuerpo.autorizacionId],
    );
    expect(fila!.accion).toBe('retrofechar_a_anio_cerrado');
  });

  it('valida la forma: acción desconocida, hash mal escrito y monto con más de dos decimales', async () => {
    const respuestas = await Promise.all([
      pedir({ accion: 'regalar' }),
      pedir({ hashDeOperacion: 'abc' }),
      pedir({ monto: '1.234' }),
      pedir({ accion: 'aceptar_devolucion' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([400, 400, 400, 400]);
  });

  it('sin el hash de la operación no se autoriza', async () => {
    const respuesta = await pedir({ hashDeOperacion: null });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_incompleta');
  });
});

describe('aceptar un turno de punta a punta', () => {
  it('Beto acepta con su credencial, Ana abre el turno a su nombre, y la aceptación no vale dos veces', async () => {
    const cajaId = await nuevaCaja('Caja compartida de Ana y Beto');
    await asignador.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: [cajaId] });
    const aceptacion = await pedir({
      cajaId,
      accion: 'aceptar_turno',
      usuario: usuarioDeBeto,
      monto: null,
      hashDeOperacion: null,
      fondoInicial: '100.00',
    });
    const abrir = (autorizacionId: string) =>
      ana.post(TURNOS, { cajaId, fondoInicial: '100.00', responsableId: idDeBeto, autorizacionId });

    const abierto = await abrir(aceptacion.cuerpo.autorizacionId);
    await comoPropietario(
      `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}' where id = $1`,
      [abierto.cuerpo.id],
    );
    const repetida = await abrir(aceptacion.cuerpo.autorizacionId);

    expect(aceptacion.estado).toBe(201);
    expect(abierto.estado).toBe(201);
    expect(abierto.cuerpo).toMatchObject({ responsableId: idDeBeto });
    expect(repetida.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('una aceptación para otro fondo no abre el turno', async () => {
    const cajaId = await nuevaCaja('Caja con otro fondo');
    await asignador.put(`${ACCESOS}/${idDeBeto}`, { cajaIds: [cajaId] });
    const aceptacion = await pedir({
      cajaId,
      accion: 'aceptar_turno',
      usuario: usuarioDeBeto,
      monto: null,
      hashDeOperacion: null,
      fondoInicial: '50.00',
    });

    const respuesta = await ana.post(TURNOS, {
      cajaId,
      fondoInicial: '100.00',
      responsableId: idDeBeto,
      autorizacionId: aceptacion.cuerpo.autorizacionId,
    });

    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });
});
