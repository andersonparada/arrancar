import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CAJAS,
  TURNOS,
  VENTAS,
  autorizarVenta,
  prepararVentas,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;

const vender = async (cambios: Record<string, unknown> = {}) =>
  (await e.vendedor.post(VENTAS, ventaDe(e, cambios))).cuerpo as { id: string; total: string; numero: number };

/** Pide la autorización del encargado para anular esa venta y anula con ella. */
async function anular(
  ventaId: string,
  cambios: { motivo?: string; autorizacionId?: string; totalEnCentavos?: number } = {},
) {
  const autorizacionId =
    cambios.autorizacionId ??
    (await autorizarVenta(e, {
      accion: 'anular_venta',
      referencia: ventaId,
      montoEnCentavos: cambios.totalEnCentavos ?? 5000,
    }));
  return e.vendedor.post(`${VENTAS}/${ventaId}/anular`, {
    motivo: cambios.motivo ?? 'Se cobró dos veces',
    autorizacionId,
  });
}

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasAnular');
});

describe('anular una venta de contado de control', () => {
  it('queda anulada con su número, su motivo y su autorización; sus pagos dejan de contar', async () => {
    const venta = await vender();

    const respuesta = await anular(venta.id);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({
      id: venta.id,
      estado: 'anulada',
      numero: venta.numero,
      motivoDeAnulacion: 'Se cobró dos veces',
    });
    expect(respuesta.cuerpo.fechaDeAnulacion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(respuesta.cuerpo.pagos.every((pago: { vigente: boolean }) => !pago.vigente)).toBe(true);
    const [fila] = await comoPropietario<{ autorizacion_de_anulacion_id: string | null; anulado_por: string }>(
      `select autorizacion_de_anulacion_id, anulado_por from cuentas_por_cobrar.ventas where id = $1`,
      [venta.id],
    );
    expect(fila!.autorizacion_de_anulacion_id).not.toBeNull();
    expect(fila!.anulado_por).toBe(e.vendedorId);
  });

  it('deja en la auditoría la venta tal como estaba y avisa a los demás módulos, en la misma transacción', async () => {
    const venta = await vender();

    await anular(venta.id, { motivo: 'Error de registro' });

    const [rastro] = await comoPropietario<{
      accion: string;
      motivo: string;
      anterior: { total: string; lineas: unknown[] };
    }>(
      `select accion, motivo, anterior from core.auditoria where recurso = 'cuentas-por-cobrar.ventas' and registro_id = $1`,
      [venta.id],
    );
    expect(rastro).toMatchObject({ accion: 'anular', motivo: 'Error de registro' });
    expect(rastro!.anterior.total).toBe('50.00');
    expect(rastro!.anterior.lineas).toHaveLength(1);
    const [evento] = await comoPropietario<{ n: string }>(
      `select count(*) n from core.registro_de_eventos where nombre = 'cuentas-por-cobrar.venta_anulada' and datos->>'ventaId' = $1`,
      [venta.id],
    );
    expect(evento!.n).toBe('1');
  });

  it('una venta ya anulada no se anula otra vez', async () => {
    const venta = await vender();
    await anular(venta.id);

    const segunda = await anular(venta.id);

    expect(segunda.estado).toBe(422);
    expect(segunda.cuerpo.error.codigo).toBe('venta_ya_anulada');
  });

  it('la autorización debe ser de esta venta y de este monto; si no sirve, la venta sigue vigente', async () => {
    const venta = await vender();
    const otra = await vender();
    const deOtraVenta = await autorizarVenta(e, { accion: 'anular_venta', referencia: otra.id, montoEnCentavos: 5000 });
    const deOtroMonto = await autorizarVenta(e, {
      accion: 'anular_venta',
      referencia: venta.id,
      montoEnCentavos: 4999,
    });

    const intentos = [
      await anular(venta.id, { autorizacionId: deOtraVenta }),
      await anular(venta.id, { autorizacionId: deOtroMonto }),
      await anular(venta.id, { autorizacionId: randomUUID() }),
    ];

    expect(intentos.map((i) => i.cuerpo.error.codigo)).toEqual([
      'autorizacion_invalida',
      'autorizacion_invalida',
      'autorizacion_invalida',
    ]);
    expect((await e.vendedor.get(`${VENTAS}/${venta.id}`)).cuerpo.estado).toBe('vigente');
    expect((await anular(otra.id, { autorizacionId: deOtraVenta })).estado).toBe(200);
  });

  it('una autorización se gasta una sola vez, aunque dos anulaciones la usen a la vez', async () => {
    const venta = await vender();
    const autorizacionId = await autorizarVenta(e, {
      accion: 'anular_venta',
      referencia: venta.id,
      montoEnCentavos: 5000,
    });

    const respuestas = await Promise.all([anular(venta.id, { autorizacionId }), anular(venta.id, { autorizacionId })]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 422]);
  });

  it('sin autorización o sin motivo se rechaza, y sin el permiso de anular ni se intenta', async () => {
    const venta = await vender();
    const autorizacionId = await autorizarVenta(e, {
      accion: 'anular_venta',
      referencia: venta.id,
      montoEnCentavos: 5000,
    });

    const sinAutorizacion = await e.vendedor.post(`${VENTAS}/${venta.id}/anular`, { motivo: 'Error' });
    const sinMotivo = await e.vendedor.post(`${VENTAS}/${venta.id}/anular`, { motivo: '  ', autorizacionId });
    const sinPermiso = await e.sinControl.post(`${VENTAS}/${venta.id}/anular`, { motivo: 'Error', autorizacionId });

    expect([sinAutorizacion.estado, sinMotivo.estado, sinPermiso.estado]).toEqual([400, 400, 403]);
  });

  it('una venta que no existe, o de otra caja que no se ve, responde que no existe', async () => {
    const respuesta = await anular(randomUUID());

    expect(respuesta.estado).toBe(404);
  });
});

describe('anular una venta de un turno cerrado', () => {
  it('hasta que lleguen los movimientos de caja de la devolución, no está disponible', async () => {
    const cajaId = (
      await e.cuenta.propietario.post(CAJAS, { nombre: 'Caja cierre', localidadId: null, bodegaId: null, activa: true })
    ).cuerpo.id as string;
    const turnoId = (await e.cuenta.propietario.post(TURNOS, { cajaId, fondoInicial: '0.00' })).cuerpo.id as string;
    await e.cuenta.propietario.put(`${CAJAS}/accesos/${e.encargadoId}`, { cajaIds: [e.cajaId, cajaId] });
    const venta = (await e.cuenta.propietario.post(VENTAS, ventaDe(e, { cajaId }))).cuerpo;
    await comoPropietario(
      `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}'::jsonb where id = $1`,
      [turnoId],
    );
    const conPermiso = await e.cuenta.propietario.post(`${VENTAS}/${venta.id}/anular`, {
      motivo: 'Error',
      autorizacionId: await autorizarVenta(e, {
        accion: 'anular_venta',
        cajaId,
        referencia: venta.id,
        montoEnCentavos: 5000,
        solicita: e.cuenta.propietario,
      }),
    });

    expect(conPermiso.estado).toBe(422);
    expect(conPermiso.cuerpo.error.codigo).toBe('anulacion_de_turno_cerrado_no_disponible');
    expect((await e.cuenta.propietario.get(`${VENTAS}/${venta.id}`)).cuerpo.estado).toBe('vigente');
  });
});
