/** La factura del día del pequeño contribuyente (D1-i, art. 49 de la Ley del IVA): qué ventas puede cubrir. */
import { MAXIMO_DE_VENTAS_DEL_DIA } from '../../core/contratos/cuentas-por-cobrar-factura-del-dia.contratos.js';
import type { FacturaDelDiaPreparada } from '../../core/contratos/cuentas-por-cobrar-factura-del-dia.contratos.js';
import { aCentavos, deCentavosConMiles } from '../../core/compartido/dominio/centavos.js';
import { DevolucionEnFacturaDelDia } from './errores-de-devolucion-de-venta.js';
import { noSePuede, POR_QUE, VentaNoSePuedeLigar, type VentaQueSeLiga } from './liga-de-factura.js';

/** El límite de la venta menor, en quetzales: por la fecha desde la que rige. Un número suelto es el de siempre. */
export type TopeDeVentaMenor = number | Readonly<Record<string, number>>;

/** Decreto 4-2012: la primera vigencia. */
const DESDE = '2012-02-25';
export const TOPE_DE_VENTA_MENOR: Record<string, number> = { [DESDE]: 50 };

/** El límite en centavos que rige ese día (el de la entrega); nulo si ninguno había empezado. */
export function topeDeVentaMenorEn(tope: TopeDeVentaMenor, dia: string): number | null {
  const vigencias = typeof tope === 'number' ? { [DESDE]: tope } : tope;
  const desde = Object.keys(vigencias)
    .filter((fecha) => fecha <= dia)
    .sort()
    .at(-1);
  return desde === undefined ? null : aCentavos(vigencias[desde]!.toFixed(2));
}

export interface VentaDelDiaQueSeLiga extends VentaQueSeLiga {
  inscrita: boolean;
  regimenIva: string | null;
  felExterna: boolean;
  /** El neto de lo devuelto. */
  totalCentavos: number;
  /** Con lo devuelto: contra él se mide el límite. */
  totalOriginalCentavos: number;
  localidadId: string | null;
  conSaldo: boolean;
  lineas: readonly { tipo: string }[];
}

export interface FacturaDelDiaPorRevisar {
  fecha: string;
  localidadId: string | null;
  motivo: string | null;
  tope: TopeDeVentaMenor;
}

/** Por su estado: lo que la haría imposible de ligar o de contar en esa factura. */
function porQueNoSirve(venta: VentaDelDiaQueSeLiga, fecha: string): string | null {
  // La devuelta en parte entra por su neto.
  if (venta.motivo && venta.motivo !== 'con_devolucion') return `no se puede ligar: ${POR_QUE[venta.motivo]}.`;
  if (venta.fecha > fecha) return `no se puede ligar: ${POR_QUE.entrega_posterior}.`;
  if (venta.regimenIva !== 'pequeno_contribuyente') return 'no es de cuando la empresa era pequeño contribuyente.';
  if (venta.felExterna) return 'ya tiene una factura hecha fuera.';
  return venta.totalCentavos <= 0 ? 'se devolvió completa.' : null;
}

/** El límite se mide con el total original: una venta de Q60 con devoluciones no se vuelve menor. */
function porQueNoEsMenor(venta: VentaDelDiaQueSeLiga, tope: TopeDeVentaMenor): string | null {
  const limite = topeDeVentaMenorEn(tope, venta.fecha);
  if (limite !== null && venta.totalOriginalCentavos < limite) return null;
  const cual = limite === null ? 'no tiene límite de venta menor' : `es de Q${deCentavosConMiles(limite)} o más`;
  return `${cual}: lleva su propia factura.`;
}

function porQueNoEntra(venta: VentaDelDiaQueSeLiga, { fecha, tope }: FacturaDelDiaPorRevisar): string | null {
  const porSuEstado = porQueNoSirve(venta, fecha) ?? porQueNoEsMenor(venta, tope);
  if (porSuEstado) return porSuEstado;
  const sinCobrar = venta.conSaldo && venta.lineas.some(({ tipo }) => tipo === 'servicio');
  return sinCobrar ? 'es un servicio sin cobrar completo: se factura al cobrarlo.' : null;
}

/** De un solo establecimiento: el de la factura, si lo dice y las cajas lo tienen. */
function exigirUnEstablecimiento(ventas: readonly VentaDelDiaQueSeLiga[], localidadId: string | null): void {
  const distintos = new Set(ventas.map((venta) => venta.localidadId));
  const [primero] = distintos;
  if (distintos.size > 1) {
    throw new VentaNoSePuedeLigar('Son ventas de establecimientos distintos: cada uno lleva su factura del día.');
  }
  if (localidadId && primero && primero !== localidadId) {
    throw new VentaNoSePuedeLigar('Las ventas son de otro establecimiento que el de la factura.');
  }
}

function diasCubiertos(ventas: readonly VentaDelDiaQueSeLiga[], motivo: string | null): FacturaDelDiaPreparada {
  const dias = ventas.map(({ fecha }) => fecha).sort();
  const [desde, hasta] = [dias[0]!, dias.at(-1)!];
  if (desde.slice(0, 7) !== hasta.slice(0, 7)) {
    throw new VentaNoSePuedeLigar('Son ventas de meses distintos: lo resuelve su contador.');
  }
  if (desde !== hasta && !motivo) {
    throw new VentaNoSePuedeLigar('La ley pide una factura por día: para cubrir varios días escriba el motivo.');
  }
  return { desde, hasta, motivo };
}

/** Todas a la vista de quien registra, que entren, de un establecimiento y de un mes. @throws VentaNoSePuedeLigar */
export function exigirVentasDelDia(
  ventas: readonly VentaDelDiaQueSeLiga[],
  factura: FacturaDelDiaPorRevisar,
): FacturaDelDiaPreparada {
  if (ventas.some(({ oculta }) => oculta)) {
    throw new VentaNoSePuedeLigar('Solo puede juntar ventas de las cajas que usted ve.');
  }
  if (ventas.length > MAXIMO_DE_VENTAS_DEL_DIA) {
    throw new VentaNoSePuedeLigar(`Una factura cubre hasta ${MAXIMO_DE_VENTAS_DEL_DIA} ventas.`);
  }
  for (const venta of ventas) {
    const porQue = porQueNoEntra(venta, factura);
    if (porQue) throw noSePuede(venta, porQue);
  }
  exigirUnEstablecimiento(ventas, factura.localidadId);
  return diasCubiertos(ventas, factura.motivo);
}

export interface VentaEnLaFacturaDelDia {
  /** «A-123». */
  factura: string | null;
  /** Lo que la factura incluyó de la venta. */
  ligadoCentavos: number;
}

/** Lo que hace falta de una línea vendida para saber cuánto queda de la venta. */
interface LineaConDevuelto {
  lineaDeComboId: string | null;
  totalCentavos: number;
  devueltaCentavos: number;
}

/**
 * Lo vendido menos lo devuelto. Los componentes de un combo no cuentan: repiten el total de su línea, y lo devuelto va
 * entero en ella.
 */
export const netoDeLaVenta = (lineas: readonly LineaConDevuelto[]): number =>
  lineas
    .filter(({ lineaDeComboId }) => lineaDeComboId === null)
    .reduce((suma, linea) => suma + linea.totalCentavos - linea.devueltaCentavos, 0);

/**
 * Anular una devolución se permite si lo que queda de la venta no pasa del monto incluido en su factura del día: con una
 * devolución posterior a la factura, sí; con una anterior, no.
 * @throws DevolucionEnFacturaDelDia
 */
export function exigirQueLaFacturaDelDiaCubra(
  { factura, ligadoCentavos }: VentaEnLaFacturaDelDia,
  netoCentavos: number,
): void {
  if (netoCentavos <= ligadoCentavos) return;
  const [ligado, falta] = [ligadoCentavos, netoCentavos - ligadoCentavos].map(deCentavosConMiles);
  throw new DevolucionEnFacturaDelDia(
    `Esta venta ya está en la factura del día ${factura ?? ''} por Q${ligado}, sin lo devuelto. Si anula la ` +
      `devolución, Q${falta} quedarían sin factura. Si la factura todavía se puede anular, anúlela y haga otra. Si ya ` +
      'no se puede, anote una venta nueva por lo que el cliente se llevó, con su factura.',
  );
}
