import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearAutorizador, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS, embargoDe } from './planilla-descuentos.soporte.js';
import {
  PAGO,
  limpiarEscenaDeAvisos,
  prepararEscenaDeAvisos,
  type EscenaDeAvisos,
} from './planilla-finiquito-embargo-avisos.soporte.js';

/** PL-8f, novena revisión (2026-12-21): los avisos, la marca y la ubicación de un embargo frente a los finiquitos. */
const entorno = usarEntornoApi();
const A = 'embargo_tras_aprobar_el_finiquito';
const B = 'embargo_anterior_al_pago_del_finiquito';
const POR_AUTORIZAR = 'queda_por_autorizar';
const MARCA_A = 'Embargo registrado con un finiquito aprobado y sin pagar';
const MARCA_B = 'Embargo notificado antes del pago del finiquito y no retenido en él';
const enDia = (fecha: string) => fecha.split('-').reverse().join('/');

let escena: EscenaDeAvisos;

beforeAll(async () => {
  escena = await prepararEscenaDeAvisos(entorno);
});

afterAll(limpiarEscenaDeAvisos);

const orden = (trabajadorId: string, fecha: string, cambios: Record<string, unknown> = {}) =>
  embargoDe(escena.escenario, {
    trabajadorId,
    clase: 'embargo_alimentos',
    enLaLiquidacion: 'hasta_el_limite',
    fechaDeInicio: fecha,
    fechaDeNotificacion: fecha,
    ...cambios,
  });

const registrar = (cuerpo: Record<string, unknown>, cliente: ClienteApi = escena.cuenta.propietario) =>
  cliente.post(RUTA_DE_DESCUENTOS, cuerpo);

interface Advertencia {
  codigo: string;
  detalle: string;
}

async function registrado(cuerpo: Record<string, unknown>) {
  const respuesta = await registrar(cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const advertencias: Advertencia[] = respuesta.cuerpo.advertencias ?? [];
  return { id: respuesta.cuerpo.id as string, codigos: advertencias.map(({ codigo }) => codigo), advertencias };
}

const marcasDe = async (id: string) =>
  (
    await comoPropietario<{ motivo: string | null }>(
      "select motivo from core.auditoria where recurso = 'planilla.descuentos' and registro_id = $1 order by creado_en",
      [id],
    )
  ).map(({ motivo }) => motivo);

async function autorizarPendientes(descuentoId: string): Promise<void> {
  const autorizador = await crearAutorizador(entorno, escena.cuenta, 'Avisos');
  const bandeja = await autorizador.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada');
  for (const solicitud of bandeja.cuerpo as Array<{ id: string; descuentoId: string; tipo: string }>) {
    if (solicitud.descuentoId !== descuentoId || solicitud.tipo !== 'corregir_lo_que_pide') continue;
    expect((await resolverSolicitud(autorizador, solicitud.id)).estado).toBe(200);
  }
}

describe('embargo con un finiquito aprobado sin pagar', () => {
  it('notificado antes del fin y registrado después de aprobar: aviso y marca', async () => {
    const { id, fin } = escena.personas.porPagar;

    const embargo = await registrado(orden(id, '2026-03-02'));

    expect(embargo.codigos).toEqual([A]);
    expect(embargo.advertencias[0]?.detalle).toContain(enDia(fin));
    expect(await marcasDe(embargo.id)).toEqual([MARCA_A]);
  });

  it('con reingreso: aviso y marca, y corre en la relación nueva', async () => {
    const { id } = escena.personas.porPagarConReingreso;

    const embargo = await registrado(orden(id, '2026-04-10'));

    expect(embargo.codigos).toEqual([A]);
    expect(await marcasDe(embargo.id)).toEqual([MARCA_A]);
    const [fila] = await comoPropietario<{ localidad_id: string }>(
      'select localidad_id from planilla.descuentos_programados where id = $1',
      [embargo.id],
    );
    expect(fila?.localidad_id).toBe(escena.otra.localidadId);
  });

  it('quien solo ve la localidad nueva también recibe el aviso', async () => {
    await avisaAQuienSoloVeLaLocalidad(escena.personas.porPagarConReingreso.id, escena.otra.localidadId);
  });

  it('la última relación ya se pagó y una anterior no: avisa de la anterior', async () => {
    const { id, fin } = escena.personas.anteriorPorPagar;

    const embargo = await registrado(orden(id, '2026-05-15'));

    expect(embargo.codigos).toEqual([A]);
    expect(embargo.advertencias[0]?.detalle).toContain(enDia(fin));
  });

  it('con no_alcanza no avisa ni marca, y al corregirla a hasta_el_limite sí', async () => {
    const cuerpo = orden(escena.personas.porPagar.id, '2026-04-10', { enLaLiquidacion: 'no_alcanza' });
    const embargo = await registrado(cuerpo);
    expect(embargo.codigos).toEqual([]);
    expect(await marcasDe(embargo.id)).toEqual([null]);

    const ruta = `${RUTA_DE_DESCUENTOS}/${embargo.id}`;
    const corregido = await escena.cuenta.propietario.put(ruta, { ...cuerpo, enLaLiquidacion: 'hasta_el_limite' });

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    // Hay otras órdenes vigentes: lo que pide lo cambia otra persona, y la marca llega al autorizarlo.
    expect(corregido.cuerpo.advertencias).toEqual([expect.objectContaining({ codigo: POR_AUTORIZAR })]);
    await autorizarPendientes(embargo.id);
    // La edición que quedó entera por autorizar no escribió nada: no deja entrada.
    expect(await marcasDe(embargo.id)).toEqual([null, MARCA_A]);
    const sinCambios = await escena.cuenta.propietario.put(ruta, {
      ...cuerpo,
      enLaLiquidacion: 'hasta_el_limite',
      expediente: '01234-2026-00002',
    });
    expect(sinCambios.cuerpo.advertencias).toEqual([]);
  });
});

/** Quien solo ve la localidad nueva recibe el aviso del finiquito de la anterior. */
async function avisaAQuienSoloVeLaLocalidad(trabajadorId: string, localidadId: string): Promise<void> {
  const limitado = await crearUsuarioConPermisos(entorno, escena.cuenta, {
    nombres: 'Solo',
    apellidos: 'La localidad nueva',
    permisos: [
      'planilla.descuentos.ver',
      'planilla.descuentos.crear',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver',
      'terceros.ver',
    ],
  });
  const usuarioId = (await limitado.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await escena.cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [localidadId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);

  const respuesta = await registrar(orden(trabajadorId, '2026-04-12'), limitado);

  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  expect(respuesta.cuerpo.advertencias).toEqual([expect.objectContaining({ codigo: A })]);
}

describe('embargo con el finiquito ya pagado', () => {
  it.each([
    ['antes del pago', '2026-04-15', 'pagada'],
    ['el mismo día del pago', PAGO, 'pagada'],
    ['antes del pago y con reingreso', '2026-03-25', 'pagadaConReingreso'],
    ['el mismo día y con reingreso', PAGO, 'pagadaConReingreso'],
  ] as const)('notificado %s: se registra con el aviso y su marca', async (_caso, fecha, persona) => {
    const { id, fin } = escena.personas[persona];

    const embargo = await registrado(orden(id, fecha));

    expect(embargo.codigos).toEqual([B]);
    expect(embargo.advertencias[0]?.detalle).toContain(enDia(fin));
    expect(await marcasDe(embargo.id)).toEqual([MARCA_B]);
  });

  it('notificado después del pago: con reingreso se registra sin aviso y sin él se rechaza', async () => {
    expect((await registrado(orden(escena.personas.pagadaConReingreso.id, '2026-05-15'))).codigos).toEqual([]);

    const rechazado = await registrar(orden(escena.personas.pagada.id, '2026-05-15'));

    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('embargo_activo_en_terminacion');
  });

  it('con un reingreso posterior a la fecha de inicio de la orden se registra', async () => {
    expect((await registrado(orden(escena.personas.reingresoTardio.id, '2026-05-15'))).codigos).toEqual([]);
  });

  it('con no_alcanza se registra sin aviso', async () => {
    const embargo = await registrado(orden(escena.personas.pagada.id, '2026-04-15', { enLaLiquidacion: 'no_alcanza' }));

    // Es anterior a otra orden de la persona: su fecha queda por confirmar, sin aviso del finiquito.
    expect(embargo.codigos).toEqual([POR_AUTORIZAR]);
  });
});

describe('avisos de lo escrito en la orden', () => {
  it('notificada antes de su fecha de inicio', async () => {
    const id = await escena.nuevoTrabajador();

    const embargo = await registrado(orden(id, '2026-04-10', { fechaDeNotificacion: '2026-04-01' }));

    expect(embargo.codigos).toEqual(['embargo_notificado_antes_de_su_inicio']);
  });

  it('alimentos atrasados de más de seis meses: avisa al guardar y al corregir, sin bloquear', async () => {
    const id = await escena.nuevoTrabajador();
    const cuerpo = orden(id, '2026-04-10', { alimentosAtrasadosDesde: '2025-01-01', alcanzaIndemnizacion: true });

    const embargo = await registrado(cuerpo);
    const corregido = await escena.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${embargo.id}`, cuerpo);

    expect(embargo.codigos).toEqual(['alimentos_por_separar']);
    expect(corregido.cuerpo.advertencias.map((a: Advertencia) => a.codigo)).toEqual(['alimentos_por_separar']);
  });
});

describe('la función que mira los finiquitos', () => {
  const FIRMA = 'planilla.finiquitos_ante_el_embargo(uuid, date, date, date, uuid)';

  it('no la ejecuta `public` y sin empresa activa no devuelve nada', async () => {
    const [privilegio] = await comoPropietario<{ publica: boolean; aplicacion: boolean }>(
      `select has_function_privilege('public', $1, 'execute') as publica,
              has_function_privilege('arrancar_app', $1, 'execute') as aplicacion`,
      [FIRMA],
    );
    const filas = await comoPropietario(
      "select * from planilla.finiquitos_ante_el_embargo($1, '2026-04-10', '2026-04-10', '2026-12-01', null)",
      [escena.personas.porPagar.id],
    );

    expect(privilegio).toEqual({ publica: false, aplicacion: true });
    expect(filas).toEqual([]);
  });
});
