/**
 * Prueba de integración contra PostgreSQL: los reportes de cartera por clase con cargos y recibos de las dos clases,
 * cruces, un traslado, un cobro anulado y vuelto a registrar, retenciones solas y anticipos de servicio (casos A a D
 * de la revisión de CXC-7).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { armarAnticiposSinFactura } from '../../dominio/reportes-de-cartera/anticipos-sin-factura.js';
import { armarCobrosRealizados } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import { armarEstadoDeCuenta } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import { armarSaldosAFavor } from '../../dominio/reportes-de-cartera/saldos-a-favor.js';
import {
  aplicar,
  comprobante,
  crearClienteDeCartera,
  cruzar,
  factura,
  facturaDelLibro,
  recibo,
  trasladar,
} from './clases-de-cartera.soporte.js';
import { ConsultasDeReportesDeCarteraDrizzle } from './consultas-de-reportes-de-cartera.drizzle.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  insertarRetencionRecibida,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';
import { cobradoPorClase, esperarPorClase } from './reportes-de-cartera.soporte.js';
import { origenDeVentaDeLosCobros } from './origen-de-venta-de-cobros.drizzle.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

let e: Escenario;
const cliente: Record<'a' | 'quitado' | 'b' | 'd' | 'retenciones' | 'anticipo', string> = {} as never;
let facturaD: string;
let comprobanteB: string;
let anticipoId: string;
let comprobanteDelAnticipo: string;

beforeAll(async () => {
  e = await armarEscenario('reportesporclase');
  for (const nombre of ['a', 'quitado', 'b', 'd', 'retenciones', 'anticipo'] as const) {
    cliente[nombre] = await crearClienteDeCartera(e, `Cliente ${nombre}`);
  }
  await casoA(cliente.a);
  await casoQuitado();
  await casoB();
  await casoD();
  await casoDeRetenciones();
  await casoDeAnticipo();
});

afterAll(async () => {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

/** Anticipo de control de 1,000 (10-ene), factura de 1,000 (20-ene) y cruce (5-feb). */
async function casoA(clienteId: string) {
  const cobroId = await recibo(e, { clienteId, monto: '1000.00', fecha: '2026-01-10', clase: 'pago_de_control' });
  const cargoId = await factura(e, { clienteId, total: '1000.00', fecha: '2026-01-20' });
  return cruzar(e, { clienteId, cobroId, cargoId, monto: '1000.00', fecha: '2026-02-05' });
}

/** El caso A con el cruce quitado el 1 de marzo. */
async function casoQuitado() {
  const [aplicacion] = await casoA(cliente.quitado);
  await comoPropietario(
    `update cuentas_por_cobrar.aplicaciones_de_cobros set vigente = false, actualizado_en = '2026-03-01T18:00:00Z'
     where id = $1`,
    [aplicacion!.id],
  );
}

/** Recibo formal de 50 sin aplicar, comprobante de control de 50 y cruce (5-feb). */
async function casoB() {
  const clienteId = cliente.b;
  const cobroId = await recibo(e, { clienteId, monto: '50.00', fecha: '2026-01-10' });
  comprobanteB = await comprobante(e, { clienteId, total: '50.00', fecha: '2026-01-10' });
  await cruzar(e, { clienteId, cobroId, cargoId: comprobanteB, monto: '50.00', fecha: '2026-02-05' });
}

/** Factura de 100; el recibo del 28-feb se anula el 3-mar y se registra otro con fecha 28-feb. */
async function casoD() {
  const clienteId = cliente.d;
  facturaD = await factura(e, { clienteId, total: '100.00', fecha: '2026-02-01' });
  const comun = { clienteId, monto: '100.00', fecha: '2026-02-28' };
  const anulacion = {
    estado: 'anulado' as const,
    fechaDeAnulacion: '2026-03-03',
    anuladoEn: new Date('2026-03-03T18:00:00Z'),
    anuladoPor: e.usuarioA,
    motivoDeAnulacion: 'Mal registrado',
  };
  const anulado = await recibo(e, { ...comun, cambios: anulacion });
  const baja = { vigente: false, actualizadoEn: new Date('2026-03-03T18:00:00Z') };
  await aplicar(e, { ...comun, cobroId: anulado, cargoId: facturaD, cambios: baja });
  await aplicar(e, { ...comun, cobroId: await recibo(e, comun), cargoId: facturaD });
}

/** Un recibo de solo retenciones, que no trae dinero. */
async function casoDeRetenciones() {
  const clienteId = cliente.retenciones;
  const cargoId = await factura(e, { clienteId, total: '100.00', fecha: '2026-02-01' });
  const cambios = { forma: 'solo_retenciones' as const, medio: null };
  const cobroId = await recibo(e, { clienteId, monto: '0', fecha: '2026-02-10', cambios });
  const retencionRecibidaId = await insertarRetencionRecibida({ empresaId: e.empresaId, clienteId });
  await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(retencionesAplicadas).values({
      empresaId: e.empresaId,
      clienteId,
      cobroId,
      cargoId,
      retencionRecibidaId,
      monto: '5.00',
    }),
  );
}

/** Anticipo de servicio de 1,000 con la fecha pasada y 400 aplicados a un comprobante de control. */
async function casoDeAnticipo() {
  const clienteId = cliente.anticipo;
  const cambios = { naturalezaDeAnticipo: 'servicio' as const, fechaPactadaDePrestacion: '2026-02-01' };
  anticipoId = await recibo(e, { clienteId, monto: '1000.00', fecha: '2026-01-10', cambios });
  comprobanteDelAnticipo = await comprobante(e, { clienteId, total: '400.00', fecha: '2026-01-15' });
  const datos = { clienteId, cobroId: anticipoId, cargoId: comprobanteDelAnticipo };
  await cruzar(e, { ...datos, monto: '400.00', fecha: '2026-01-20' });
}

const consultar = <T>(lectura: (consultas: ConsultasDeReportesDeCarteraDrizzle) => Promise<T>): Promise<T> =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), () => lectura(new ConsultasDeReportesDeCarteraDrizzle()));

type Corte = [string, number, number];

async function esperarCortes(clienteId: string, cortes: Corte[]) {
  for (const [corte, formal, control] of cortes) await esperarPorClase(e, clienteId, { corte, formal, control });
}

const marzo = { desde: '2026-03-01', hasta: '2026-03-31' };
const enero = { desde: '2026-01-01', hasta: '2026-01-31' };
const eneroYFebrero = { desde: '2026-01-01', hasta: '2026-02-28' };

describe('saldos por clase a cada corte', () => {
  it('A: un recibo de control paga una factura con un cruce', async () => {
    await esperarCortes(cliente.a, [
      ['2026-01-15', 0, -100_000],
      ['2026-01-31', 100_000, -100_000],
      ['2026-02-05', 0, 0],
    ]);
  });

  it('A: al quitar el cruce el par se deshace ese día', async () => {
    await esperarCortes(cliente.quitado, [
      ['2026-02-28', 0, 0],
      ['2026-03-01', 100_000, -100_000],
    ]);
  });

  it('B: un recibo formal paga un comprobante, también después de facturarlo', async () => {
    await esperarCortes(cliente.b, [
      ['2026-01-31', -5_000, 5_000],
      ['2026-02-05', 0, 0],
    ]);
    const facturaId = await factura(e, { clienteId: cliente.b, total: '50.00', fecha: '2026-02-20' });
    await trasladar(e, { clienteId: cliente.b, comprobantes: [comprobanteB], facturaId, totalCentavos: 5_000 });
    await esperarCortes(cliente.b, [
      ['2026-02-05', 0, 0],
      ['2026-02-19', 0, 0],
      ['2026-02-20', 0, 0],
    ]);
  });

  it('B: con «Todas» el par no sale; para Excel sí', async () => {
    const hechos = await consultar((c) => c.hechosDelCliente(cliente.b, '2026-02-06'));
    const opciones = { desde: '2026-01-01', hasta: '2026-02-06', clase: 'todas' as const, mostrarAnulados: false };
    const conceptos = (conPares: boolean) =>
      armarEstadoDeCuenta(hechos, { ...opciones, conPares }).lineas.map((l) => l.concepto);
    expect(conceptos(false)).not.toContain('cruce');
    expect(conceptos(true).filter((c) => c === 'cruce')).toHaveLength(2);
  });

  it('D: un cargo cobrado de más a la fecha no se oculta, y dice qué recibo se anuló', async () => {
    await esperarCortes(cliente.d, [
      ['2026-02-28', -10_000, 0],
      ['2026-03-03', 0, 0],
    ]);
    const cartera = await consultar((c) => c.carteraAl('2026-02-28', cliente.d));
    const reporte = armarSaldosAFavor(cartera, '2026-02-28');
    expect(reporte.filas.map((f) => [f.origen, f.montoCentavos])).toEqual([['cobrado_de_mas', 10_000]]);
    expect(reporte.detalleDeMas[0]!.cobrosAnulados).toEqual([
      { numero: expect.any(String), fechaDeBaja: '2026-03-03' },
    ]);
  });
});

describe('cobros realizados por clase', () => {
  it('A: el anticipo es de control hasta que el cruce lo pasa a la factura', async () => {
    expect(await cobradoPorClase(e, cliente.a, enero)).toEqual({ formal: 0, control: 100_000, todas: 100_000 });
    expect(await cobradoPorClase(e, cliente.a, eneroYFebrero)).toEqual({ formal: 100_000, control: 0, todas: 100_000 });
  });

  it('D: cada mes queda como se entregó y el anulado sale aparte', async () => {
    const febrero = { desde: '2026-02-01', hasta: '2026-02-28' };
    expect((await cobradoPorClase(e, cliente.d, febrero)).todas).toBe(20_000);
    const filas = await consultar((c) => c.cobrosDelPeriodo({ ...marzo, clienteId: cliente.d }));
    const reporte = armarCobrosRealizados(filas, { ...marzo, clase: 'formal' });
    expect(reporte.totales.cobradoCentavos).toBe(0);
    expect(reporte.anulados.map((c) => c.deLaClaseCentavos)).toEqual([10_000]);
    const rango = { desde: '2026-02-01', hasta: '2026-03-31' };
    expect((await cobradoPorClase(e, cliente.d, rango)).todas).toBe(10_000);
  });

  it('un recibo de solo retenciones sale en «Solo formales», en cero, con su retención', async () => {
    const rango = { desde: '2026-02-01', hasta: '2026-02-28' };
    const filas = await consultar((c) => c.cobrosDelPeriodo({ ...rango, clienteId: cliente.retenciones }));
    const de = (clase: 'formal' | 'control') => armarCobrosRealizados(filas, { ...rango, clase }).cobros;
    expect(de('formal')).toEqual([expect.objectContaining({ deLaClaseCentavos: 0, retenidoCentavos: 500 })]);
    expect(de('control')).toEqual([]);
  });
});

describe('anticipos con servicio vencido', () => {
  const armar = async (inscrita: boolean) => {
    const anticipos = await consultar((c) => c.anticiposDeServicio());
    return armarAnticiposSinFactura(anticipos, { hoy: '2026-03-01', inscrita, incluirSinVencer: false }).filas;
  };

  it('lo aplicado a un comprobante solo liquida en una empresa no inscrita; al facturarlo, en las dos', async () => {
    expect(await armar(true)).toEqual([
      expect.objectContaining({ conControlCentavos: 40_000, facturadoCentavos: 0, sinFacturaCentavos: 100_000 }),
    ]);
    expect((await armar(false))[0]!.sinFacturaCentavos).toBe(60_000);
    const clienteId = cliente.anticipo;
    const facturaId = await factura(e, { clienteId, total: '400.00', fecha: '2026-02-20' });
    const comprobantes = [comprobanteDelAnticipo];
    await trasladar(e, { clienteId, comprobantes, facturaId, totalCentavos: 40_000 });
    expect(await armar(true)).toEqual([
      expect.objectContaining({ facturadoCentavos: 40_000, conControlCentavos: 0, sinFacturaCentavos: 60_000 }),
    ]);
  });
});

describe('clase de lo que abonó un recibo', () => {
  it('uno formal cruzado con una venta de control dice cuánto es de cada clase', async () => {
    const clienteId = await crearClienteDeCartera(e, 'Cliente mixto');
    const comun = { clienteId, fecha: '2026-01-10' };
    const cobroId = await recibo(e, { ...comun, monto: '400.00' });
    const cargoId = await factura(e, { ...comun, total: '300.00' });
    await aplicar(e, { ...comun, cobroId, cargoId, monto: '300.00' });
    const comprobanteId = await comprobante(e, { ...comun, total: '100.00' });
    await cruzar(e, { ...comun, cobroId, cargoId: comprobanteId, monto: '100.00' });
    const origenes = await enTransaccionSegura(contextoDe(e, e.usuarioA), () => origenDeVentaDeLosCobros([cobroId]));
    // La factura sembrada es un saldo inicial: no tiene clase propia y va a la del recibo.
    expect(origenes.get(cobroId)).toMatchObject({
      aplicadoCentavos: { formal: 0, control: 10_000 },
      claseDelRecibo: 'formal',
    });
  });

  it('el recibo mixto reparte lo abonado a una factura del Libro de ventas y a una venta de control', async () => {
    const clienteId = await crearClienteDeCartera(e, 'Cliente con factura');
    const comun = { clienteId, fecha: '2026-01-10' };
    const cobroId = await recibo(e, { ...comun, monto: '400.00' });
    const cargoId = await facturaDelLibro(e, { ...comun, total: '300.00' });
    await aplicar(e, { ...comun, cobroId, cargoId, monto: '300.00' });
    const comprobanteId = await comprobante(e, { ...comun, total: '100.00' });
    await cruzar(e, { ...comun, cobroId, cargoId: comprobanteId, monto: '100.00' });
    const origenes = await enTransaccionSegura(contextoDe(e, e.usuarioA), () => origenDeVentaDeLosCobros([cobroId]));
    expect(origenes.get(cobroId)).toMatchObject({ aplicadoCentavos: { formal: 30_000, control: 10_000 } });
  });
});
