/** PL-EMB-2e: una orden que continúa a otra, con algo por autorizar, se anula o corrige su total. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { continuar, terminarPorReduccion } from './planilla-embargos-continuacion.soporte.js';
import { codigoDe, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { corregirElTotal, retenidoEn, sumaDe } from './planilla-embargos-total.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';
const MOTIVO = { motivo: 'La orden se registró dos veces' };
let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Continuada anulada');
  await terminarPorReduccion(base);
});

async function continuacionNueva(): Promise<{ id: string; solicitudId: string }> {
  const creada = await continuar(base, { montoTotal: '300.00' });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  // La fecha de recepción se hereda de la primera orden: no se pide confirmar su inicio.
  const avisos = (creada.cuerpo.advertencias ?? []) as Array<{ codigo: string }>;
  expect(avisos.map(({ codigo }) => codigo)).not.toContain('embargo_notificado_antes_de_su_inicio');
  const pendientes = await solicitudes('solicitada');
  const solicitud = pendientes.find((una) => una.descuentoId === creada.cuerpo.id && una.tipo === 'alta_anterior');
  return { id: creada.cuerpo.id as string, solicitudId: solicitud!.id };
}

async function solicitudes(estado: string) {
  const bandeja = await base.autorizador.get(`${BANDEJA}?estado=${estado}`);
  return bandeja.cuerpo as Array<{ id: string; tipo: string; descuentoId: string; motivoDeResolucion: string }>;
}

const autorizar = (id: string) => base.autorizador.post(`${BANDEJA}/${id}/resolver`, { decision: 'autorizar' });

describe('al anular se cierra lo que esperaba sobre la orden', () => {
  it('lo que pidió quien anula queda retirado, con su motivo', async () => {
    const { id, solicitudId } = await continuacionNueva();

    const anulada = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, MOTIVO);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await solicitudes('retirada')).find((una) => una.id === solicitudId)?.motivoDeResolucion).toMatch(/anuló/);
    expect(codigoDe(await autorizar(solicitudId))).toBe('autorizacion_ya_resuelta');
  });

  it('lo que pidió otra persona queda rechazado y con rastro', async () => {
    const { id, solicitudId } = await continuacionNueva();
    const anulador = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Otra',
      apellidos: 'Que anula',
      permisos: [
        'planilla.descuentos.ver',
        'planilla.descuentos.anular',
        'planilla.embargos.ver',
        'planilla.montos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });

    const anulada = await anulador.post(`${RUTA_DE_DESCUENTOS}/${id}/anular`, MOTIVO);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await solicitudes('rechazada')).map((una) => una.id)).toContain(solicitudId);
    const rastro = await comoPropietario(
      `select 1 from core.auditoria where registro_id = $1 and accion = 'descartar'`,
      [solicitudId],
    );
    expect(rastro).toHaveLength(1);
  });

  it('la base no deja autorizar nada sobre una orden anulada', async () => {
    const { id, solicitudId } = await continuacionNueva();
    await comoPropietario(
      `update planilla.descuentos_programados set estado = 'anulado', motivo = 'Anulada por fuera',
         causa_del_cierre = 'anulacion', fecha_de_anulacion = current_date where id = $1`,
      [id],
    );

    expect(codigoDe(await autorizar(solicitudId))).toBe('autorizacion_de_orden_anulada');
    // Se rechaza para que no frene lo que sigue.
    await base.autorizador.post(`${BANDEJA}/${solicitudId}/resolver`, { decision: 'rechazar', ...MOTIVO });
  });
});

describe('corregir el total de una orden que continúa a otra', () => {
  it('cuenta lo de la cadena y solo devuelve lo retenido por ella', async () => {
    const { id, solicitudId } = await continuacionNueva();
    expect((await autorizar(solicitudId)).estado).toBe(200);
    const continuada = { ...base, embargoId: id };
    expect(await retenidoEn(continuada, 1)).toBe(100);

    await corregirElTotal(continuada, { cuota: '100.00', montoTotal: '50.00' });

    const { lineas } = (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}/retenido-de-mas`)).cuerpo;
    expect(sumaDe(lineas, 'devolvible')).toBe(100);
    expect((await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo.saldo).toBe('0.00');
    expect(await retenidoEn(continuada, 2)).toBe(0);
  });
});
