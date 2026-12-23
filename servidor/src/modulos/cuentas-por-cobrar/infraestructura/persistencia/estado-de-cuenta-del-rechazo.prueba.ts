/**
 * Prueba de integración contra PostgreSQL: con un cheque rechazado y registrado días después, la diferencia menor deja
 * de contar el mismo día en la antigüedad, los saldos por cliente y el estado de cuenta, en cada clase y a cada corte,
 * también cuando el ajuste se trasladó a la factura (casos A, B y C).
 */
import { afterAll, beforeAll, describe, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import {
  aplicar,
  comprobante,
  crearClienteDeCartera,
  factura,
  recibo,
  trasladar,
} from './clases-de-cartera.soporte.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  insertarRetencionRecibida,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';
import { esperarPorClase } from './reportes-de-cartera.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

type Caso = 'a' | 'b' | 'c' | 'mes' | 'sinCobro' | 'ajustePosterior' | 'retencion';

let e: Escenario;
const cliente = {} as Record<Caso, string>;

const aMedioDia = (dia: string) => new Date(`${dia}T18:00:00Z`);

interface Ajuste {
  clienteId: string;
  documentoId: string;
  cobroId?: string;
  fecha: string;
}

const perdonar = (datos: Ajuste) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(ajustesDeSaldo).values({
      empresaId: e.empresaId,
      monto: '1.00',
      causa: 'diferencia_menor',
      motivo: 'Centavos',
      ...datos,
    }),
  );

interface Cheque {
  clienteId: string;
  cargoId: string;
  fecha: string;
  clase?: 'pago_de_control';
  ajustadoEl?: string;
}

/** Un cheque de Q100.00 aplicado a una deuda de Q101.00, con Q1.00 perdonado. */
async function cobrarConDiferencia({ clienteId, cargoId, fecha, clase, ajustadoEl }: Cheque): Promise<string> {
  const comun = { clienteId, monto: '100.00', fecha };
  const cambios = { medio: 'cheque' as const, referencia: '1001', bancoDelCheque: 'Industrial' };
  const cobroId = await recibo(e, { ...comun, cambios, ...(clase && { clase }) });
  await aplicar(e, { ...comun, cobroId, cargoId });
  await perdonar({ clienteId, documentoId: cargoId, cobroId, fecha: ajustadoEl ?? fecha });
  return cobroId;
}

/** El rechazo como queda en la base: con la fecha del banco, y todo lo que revierte con el día en que se registró. */
async function rechazar(cobroId: string, delBanco: string, registrado: string): Promise<void> {
  const cuando = aMedioDia(registrado);
  await comoPropietario(
    `update cuentas_por_cobrar.cobros set estado = 'rechazado', rechazado_en = $2, rechazado_por = $3,
       motivo_de_rechazo = 'Sin fondos', fecha_de_rechazo = $4 where id = $1`,
    [cobroId, cuando, e.usuarioA, delBanco],
  );
  await comoPropietario(
    `update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false, actualizado_en = $2
     where cobro_id = $1 and vigente`,
    [cobroId, cuando],
  );
  await comoPropietario(
    `update cuentas_por_cobrar.ajustes_de_saldo set estado = 'anulado', anulado_en = $2, anulado_por = $3,
       motivo_de_anulacion = 'Cheque rechazado' where cobro_id = $1 and estado = 'vigente'`,
    [cobroId, cuando, e.usuarioA],
  );
}

async function casoFactura(clienteId: string, { cobrado, rechazado, registrado }: Record<string, string>) {
  const cargoId = await factura(e, { clienteId, total: '101.00', fecha: cobrado! });
  await rechazar(await cobrarConDiferencia({ clienteId, cargoId, fecha: cobrado! }), rechazado!, registrado!);
}

/** Comprobante de control pagado con el cheque y facturado antes de registrar el rechazo. */
async function casoFacturado(clienteId: string, facturadoEl: string) {
  const comprobanteId = await comprobante(e, { clienteId, total: '101.00', fecha: '2026-12-01' });
  const cheque = { clienteId, cargoId: comprobanteId, fecha: '2026-12-02', clase: 'pago_de_control' as const };
  const cobroId = await cobrarConDiferencia(cheque);
  const facturaId = await factura(e, { clienteId, total: '101.00', fecha: facturadoEl });
  await trasladar(e, { clienteId, comprobantes: [comprobanteId], facturaId, totalCentavos: 10_100 });
  await rechazar(cobroId, '2026-12-10', '2026-12-15');
}

/** Un ajuste sin cobro, anulado días después. */
async function casoSinCobro(clienteId: string) {
  const cargoId = await factura(e, { clienteId, total: '101.00', fecha: '2026-12-01' });
  await perdonar({ clienteId, documentoId: cargoId, fecha: '2026-12-02' });
  await comoPropietario(
    `update cuentas_por_cobrar.ajustes_de_saldo set estado = 'anulado', anulado_en = $2, anulado_por = $3,
       motivo_de_anulacion = 'Sí se cobra' where documento_id = $1`,
    [cargoId, aMedioDia('2026-12-15'), e.usuarioA],
  );
}

/** El ajuste se hizo con una fecha posterior a la que después trajo el banco. */
async function casoAjustePosterior(clienteId: string) {
  const cargoId = await factura(e, { clienteId, total: '101.00', fecha: '2026-12-01' });
  const cheque = { clienteId, cargoId, fecha: '2026-12-02', ajustadoEl: '2026-12-12' };
  await rechazar(await cobrarConDiferencia(cheque), '2026-12-10', '2026-12-15');
}

/** El cheque trae además una retención de Q5.00: sigue restando aunque el cheque se rechace (V-7). */
async function casoRetencion(clienteId: string) {
  const cargoId = await factura(e, { clienteId, total: '106.00', fecha: '2026-12-01' });
  const cobroId = await cobrarConDiferencia({ clienteId, cargoId, fecha: '2026-12-02' });
  const retencionRecibidaId = await insertarRetencionRecibida({ empresaId: e.empresaId, clienteId });
  await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(retencionesAplicadas)
      .values({ empresaId: e.empresaId, clienteId, cobroId, cargoId, retencionRecibidaId, monto: '5.00' }),
  );
  await rechazar(cobroId, '2026-12-10', '2026-12-15');
}

beforeAll(async () => {
  e = await armarEscenario('estadodelrechazo');
  const casos: Caso[] = ['a', 'b', 'c', 'mes', 'sinCobro', 'ajustePosterior', 'retencion'];
  for (const caso of casos) cliente[caso] = await crearClienteDeCartera(e, `Cliente ${caso}`);
  await casoFactura(cliente.a, { cobrado: '2026-12-01', rechazado: '2026-12-10', registrado: '2026-12-15' });
  await casoFacturado(cliente.b, '2026-12-05');
  await casoFacturado(cliente.c, '2026-12-12');
  await casoFactura(cliente.mes, { cobrado: '2026-11-10', rechazado: '2026-11-30', registrado: '2026-12-05' });
  await casoSinCobro(cliente.sinCobro);
  await casoAjustePosterior(cliente.ajustePosterior);
  await casoRetencion(cliente.retencion);
});

afterAll(async () => {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

/** Corte, deuda formal y deuda de control, en centavos. */
type Corte = [string, number, number];

async function esperarCortes(clienteId: string, cortes: Corte[]) {
  for (const [corte, formal, control] of cortes) await esperarPorClase(e, clienteId, { corte, formal, control });
}

const SIN_DEUDA = (corte: string): Corte => [corte, 0, 0];
const FORMAL = (corte: string): Corte => [corte, 10_100, 0];

describe('estado de cuenta, saldos y antigüedad tras rechazar un cheque con diferencia menor', () => {
  it('A: sobre una factura, la deuda vuelve completa desde la fecha del banco', async () => {
    await esperarCortes(cliente.a, [
      SIN_DEUDA('2026-12-09'),
      ...['10', '12', '14', '15'].map((d) => FORMAL(`2026-12-${d}`)),
    ]);
  });

  it('B: con el ajuste trasladado a la factura antes del rechazo', async () => {
    await esperarCortes(cliente.b, [
      SIN_DEUDA('2026-12-04'),
      SIN_DEUDA('2026-12-09'),
      ...['10', '12', '15'].map((d) => FORMAL(`2026-12-${d}`)),
    ]);
  });

  it('C: facturado después del rechazo y antes de registrarlo, la deuda es de control hasta la factura', async () => {
    await esperarCortes(cliente.c, [
      SIN_DEUDA('2026-12-09'),
      ['2026-12-10', 0, 10_100],
      ['2026-12-11', 0, 10_100],
      FORMAL('2026-12-12'),
      FORMAL('2026-12-15'),
    ]);
  });

  it('con cambio de mes, noviembre cierra con la deuda completa y diciembre la recibe', async () => {
    await esperarCortes(cliente.mes, [SIN_DEUDA('2026-11-29'), FORMAL('2026-11-30'), FORMAL('2026-12-01')]);
  });

  it('un ajuste sin cobro cuenta hasta el día anterior a su anulación', async () => {
    await esperarCortes(cliente.sinCobro, [['2026-12-14', 10_000, 0], FORMAL('2026-12-15')]);
  });

  it('un ajuste con fecha posterior al rechazo no altera ningún corte', async () => {
    await esperarCortes(cliente.ajustePosterior, [
      ['2026-12-09', 100, 0],
      ...['10', '11', '12', '15'].map((d) => FORMAL(`2026-12-${d}`)),
    ]);
  });

  it('la retención del cheque rechazado sigue restando', async () => {
    await esperarCortes(cliente.retencion, [SIN_DEUDA('2026-12-09'), FORMAL('2026-12-10'), FORMAL('2026-12-15')]);
  });
});
