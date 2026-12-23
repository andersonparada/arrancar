/**
 * Prueba de integración contra PostgreSQL: «Retenido» de «Cobros realizados» se mide al mismo día que lo aplicado y
 * dice lo mismo que el renglón de retención del estado de cuenta hasta esa fecha.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { armarCobrosRealizados } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import { aplicar, crearClienteDeCartera, factura, recibo } from './clases-de-cartera.soporte.js';
import { ConsultasDeReportesDeCarteraDrizzle } from './consultas-de-reportes-de-cartera.drizzle.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  insertarRetencionRecibida,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

type Caso = 'quitadaDespues' | 'quitadaYRechazado' | 'anuladoElMismoDia';

let e: Escenario;
const cliente = {} as Record<Caso, string>;
const aMedioDia = (dia: string) => new Date(`${dia}T18:00:00Z`);

/** Factura de Q11,200.00, cheque de Q10,700.00 del 10-nov y retención de ISR de Q500.00. */
async function cobroConRetencion(clienteId: string, retencion: { quitadaEl?: string } = {}): Promise<string> {
  const cargoId = await factura(e, { clienteId, total: '11200.00', fecha: '2026-11-01' });
  const comun = { clienteId, monto: '10700.00', fecha: '2026-11-10' };
  const cambios = { medio: 'cheque' as const, referencia: '1001', bancoDelCheque: 'Industrial' };
  const cobroId = await recibo(e, { ...comun, cambios });
  await aplicar(e, { ...comun, cobroId, cargoId });
  const retencionRecibidaId = await insertarRetencionRecibida({ empresaId: e.empresaId, clienteId });
  const { quitadaEl } = retencion;
  const baja = quitadaEl ? { vigente: false, actualizadoEn: aMedioDia(quitadaEl) } : {};
  await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(retencionesAplicadas).values({
      ...{ empresaId: e.empresaId, clienteId, cobroId, cargoId, retencionRecibidaId, monto: '500.00' },
      ...baja,
    }),
  );
  return cobroId;
}

const rechazar = (cobroId: string, dia: string) =>
  comoPropietario(
    `with baja as (update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false, actualizado_en = $2
       where cobro_id = $1)
     update cuentas_por_cobrar.cobros set estado = 'rechazado', rechazado_en = $2, rechazado_por = $3,
       motivo_de_rechazo = 'Sin fondos', fecha_de_rechazo = $4 where id = $1`,
    [cobroId, aMedioDia(dia), e.usuarioA, dia],
  );

const anular = (cobroId: string, dia: string) =>
  comoPropietario(
    `with aplicadas as (update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false, actualizado_en = $2
       where cobro_id = $1),
     retenidas as (update cuentas_por_cobrar.retenciones_aplicadas set vigente = false, actualizado_en = $2
       where cobro_id = $1)
     update cuentas_por_cobrar.cobros set estado = 'anulado', anulado_en = $2, anulado_por = $3,
       motivo_de_anulacion = 'Mal registrado', fecha_de_anulacion = $4 where id = $1`,
    [cobroId, aMedioDia(dia), e.usuarioA, dia],
  );

beforeAll(async () => {
  e = await armarEscenario('retenidoalcorte');
  const casos: Caso[] = ['quitadaDespues', 'quitadaYRechazado', 'anuladoElMismoDia'];
  for (const caso of casos) cliente[caso] = await crearClienteDeCartera(e, `Cliente ${caso}`);
  await cobroConRetencion(cliente.quitadaDespues, { quitadaEl: '2026-12-10' });
  await rechazar(await cobroConRetencion(cliente.quitadaYRechazado, { quitadaEl: '2026-11-20' }), '2026-12-05');
  await anular(await cobroConRetencion(cliente.anuladoElMismoDia), '2026-11-10');
});

afterAll(async () => {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

/** «Retenido» de «Cobros realizados» desde noviembre y la retención que resta el estado de cuenta, al mismo `hasta`. */
const retenidoHasta = (clienteId: string, hasta: string) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const consultas = new ConsultasDeReportesDeCarteraDrizzle();
    const rango = { desde: '2026-11-01', hasta };
    const filas = await consultas.cobrosDelPeriodo({ ...rango, clienteId });
    const reporte = armarCobrosRealizados(filas, { ...rango, clase: 'todas' });
    const hechos = await consultas.hechosDelCliente(clienteId, hasta);
    const retenciones = hechos.filter((hecho) => hecho.concepto === 'retencion');
    return {
      cobrados: reporte.totales.retenidoCentavos,
      anulados: reporte.anulados.map((cobro) => cobro.retenidoCentavos),
      // Restado de cero: sin retenciones da 0 y no -0.
      estado: 0 - retenciones.reduce((suma, hecho) => suma + hecho.montoCentavos, 0),
    };
  });

describe('«Retenido» al mismo corte que lo aplicado', () => {
  it('quitada en diciembre con el recibo vigente: noviembre la conserva y hasta diciembre ya no', async () => {
    expect(await retenidoHasta(cliente.quitadaDespues, '2026-11-30')).toMatchObject({
      cobrados: 50_000,
      estado: 50_000,
    });
    expect(await retenidoHasta(cliente.quitadaDespues, '2026-12-31')).toMatchObject({ cobrados: 0, estado: 0 });
  });

  it('quitada en noviembre y el cheque rechazado en diciembre: noviembre no la tiene', async () => {
    expect(await retenidoHasta(cliente.quitadaYRechazado, '2026-11-30')).toMatchObject({ cobrados: 0, estado: 0 });
  });

  it('un recibo anulado el mismo día conserva su retención en «Anulados y rechazados»', async () => {
    expect(await retenidoHasta(cliente.anuladoElMismoDia, '2026-11-30')).toEqual({
      cobrados: 0,
      anulados: [50_000],
      estado: 0,
    });
  });
});
