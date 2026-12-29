/**
 * Lo que consume lo previsto: las compras del libro, las ventas y planillas, y el dinero que se movió sin documento
 * (vales, cheques y notas sueltos, anticipos). Lo que ya se cuenta por su documento no llega por dos lados.
 */
import type { DineroDirecto, HechoDeDinero } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { DatosDelDinero } from './entrada.js';
import type { HechoQueConsume } from './previsto.js';

type Bancario = Extract<DineroDirecto, { conceptoBancarioId: string }>;

/** Lo de una venta que entra en el cálculo de los impuestos. */
export type VentaGravada = Pick<
  HechoDeDinero,
  'mes' | 'baseCentavos' | 'ivaCentavos' | 'totalCentavos' | 'exportacionCentavos'
>;

/** Una venta consume ingresos; una planilla, lo devengado y aparte su cuota patronal. */
function deUnHecho(hecho: HechoDeDinero): HechoQueConsume[] {
  const { id, registradoEn, mes, clase, corrigeId, consumeCentavos, patronalCentavos = 0 } = hecho;
  const base = { id, registradoEn, mes, centavos: consumeCentavos, documentoId: id, corrigeId };
  if (clase === 'venta') return [{ ...base, medidas: ['ingreso'] }];
  const devengado: HechoQueConsume = { ...base, medidas: ['planilla'] };
  return [devengado, { ...devengado, id: `${id}:patronal`, centavos: patronalCentavos, soloDelMes: true }];
}

/**
 * Lo cobrado sin documento trae el IVA adentro y lo previsto va sin él. En régimen general se separa siempre, salvo que
 * la empresa tenga rubros de ingreso y ninguno lo pague: basta uno que sí para no perder el impuesto.
 */
function sinIva(centavos: number, { impuestos, rubros }: DatosDelDinero): number {
  const ingresos = rubros.filter((rubro) => rubro.mide === 'ingreso' && rubro.mueveDinero);
  const todoExento = ingresos.length > 0 && ingresos.every((rubro) => !rubro.pagaIva);
  const separaIva = impuestos?.regimen?.iva === 'general' && !todoExento;
  return separaIva ? Math.round((centavos * 100) / (100 + impuestos!.tasas.iva)) : centavos;
}

type Cobro = Extract<Bancario, { clase: 'cobro_bancario' }>;

/** La cuenta de ingresos a la que Contabilidad lleva el depósito; sin ella, nulo. */
function cuentaDeIngresoDe({ conceptoBancarioId }: Cobro, { contabilidad }: DatosDelDinero): string | null {
  const cuentaId = contabilidad?.cuentaDeConceptoBancario.get(conceptoBancarioId);
  return cuentaId && contabilidad!.cuentasDeIngreso.has(cuentaId) ? cuentaId : null;
}

/** En régimen general, el rubro de ingreso de la cuenta paga IVA; en otro régimen, todo ingreso tributa. */
function enRubroQueTributa(cuentaId: string, { rubros, impuestos }: DatosDelDinero): boolean {
  const otroRegimen = !!impuestos?.regimen && impuestos.regimen.iva !== 'general';
  return rubros.some((r) => r.mide === 'ingreso' && (r.pagaIva || otroRegimen) && r.cuentaIds.includes(cuentaId));
}

/**
 * Sin Contabilidad es venta el depósito de cobros a clientes, si no hay módulo de ventas que ya lo cuente. Con ella debe
 * ir a una cuenta de ingresos, y ser cobro a clientes o caer en un rubro que tributa sin ser interés ni cargo del banco.
 */
function esVenta(cobro: Cobro, datos: DatosDelDinero): boolean {
  if (!datos.contabilidad) return cobro.esCobroDeClientes && !datos.conVentas;
  const cuentaId = cuentaDeIngresoDe(cobro, datos);
  if (!cuentaId) return false;
  return cobro.esCobroDeClientes || (!cobro.esInteresOCargo && enRubroQueTributa(cuentaId, datos));
}

/**
 * El mes en que paga impuestos lo cobrado sin documento: el depósito, en el suyo; el anticipo, en el pactado de entrega
 * (o el actual, si ya pasó). Nulo si no es una venta.
 */
function mesDeLaVenta(directo: DineroDirecto, datos: DatosDelDinero): string | null {
  if (directo.clase === 'cobro_bancario') return esVenta(directo, datos) ? directo.mes : null;
  if (directo.clase !== 'anticipo') return null;
  const mesActual = `${datos.hoy.slice(0, 7)}-01`;
  return directo.mes > mesActual ? directo.mes : mesActual;
}

/**
 * Un anticipo sin aplicar o un depósito que es venta ya no están en lo previsto, pero su venta todavía paga impuestos.
 * Cuentan solo para los impuestos; el dinero ya está en el saldo de hoy.
 */
export function ventasSinDocumento(datos: DatosDelDinero): VentaGravada[] {
  const directos = datos.aportes.flatMap((aporte) => aporte.directos ?? []);
  return directos.flatMap((directo) => {
    const mes = mesDeLaVenta(directo, datos);
    if (!mes) return [];
    const baseCentavos = sinIva(directo.centavos, datos);
    const ivaCentavos = directo.centavos - baseCentavos;
    return [{ mes, baseCentavos, ivaCentavos, totalCentavos: directo.centavos, exportacionCentavos: 0 }];
  });
}

/** La venta se compara sin IVA; el ingreso que no es venta solo alcanza el rubro de su cuenta. */
function delDeposito(cobro: Cobro & HechoQueConsume, datos: DatosDelDinero): HechoQueConsume[] {
  if (esVenta(cobro, datos)) return [{ ...cobro, centavos: sinIva(cobro.centavos, datos), depositoDeVenta: true }];
  const cuentaId = cuentaDeIngresoDe(cobro, datos);
  return cuentaId ? [{ ...cobro, cuentaId, noEsVenta: true }] : [];
}

/** Un pago del banco solo se reconoce por la cuenta contable de su concepto. */
function delBanco(directo: Bancario & HechoQueConsume, datos: DatosDelDinero): HechoQueConsume[] {
  if (directo.clase === 'cobro_bancario') return delDeposito(directo, datos);
  const cuentaId = datos.contabilidad?.cuentaDeConceptoBancario.get(directo.conceptoBancarioId);
  return cuentaId ? [{ ...directo, cuentaId }] : [];
}

function deDirecto(directo: DineroDirecto, datos: DatosDelDinero): HechoQueConsume[] {
  const { id, registradoEn, mes, centavos } = directo;
  const base = { id, registradoEn, mes, centavos };
  if (directo.clase === 'anticipo')
    return [{ ...base, centavos: sinIva(centavos, datos), medidas: ['ingreso'], adelantado: true }];
  if (directo.clase === 'gasto') {
    const cuentas = datos.contabilidad?.cuentaDeConceptoDeGasto;
    const cuentaId = cuentas?.get(directo.conceptoDeGastoId) ?? cuentas?.get(null);
    return [{ ...base, medidas: ['gasto', 'compra'], conceptoId: directo.conceptoDeGastoId, cuentaId }];
  }
  const medidas = [directo.clase === 'cobro_bancario' ? 'ingreso' : 'gasto'] as const;
  return delBanco({ ...directo, medidas }, datos);
}

/** Sin Inventarios, una compra corriente también puede ser la que se presupuestó «para guardar en bodega». */
function delLibro({ compras, conInventarios }: DatosDelDinero): readonly HechoQueConsume[] {
  if (conInventarios) return compras;
  return compras.map((compra) => (compra.sinMarcas ? { ...compra, medidas: ['gasto', 'compra'] } : compra));
}

export function hechosDe(datos: DatosDelDinero): HechoQueConsume[] {
  const { aportes } = datos;
  return [
    ...delLibro(datos),
    ...aportes.flatMap((aporte) => aporte.hechos ?? []).flatMap(deUnHecho),
    ...aportes.flatMap((aporte) => aporte.directos ?? []).flatMap((directo) => deDirecto(directo, datos)),
  ];
}
