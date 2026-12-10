import type { RetencionDelLibro } from './avisos-de-pagos.js';
import type { DocumentoPorPagar } from './documento-por-pagar.js';
import { CuentaDelPagoNoEsTarjeta, FechaDeConsumoFutura, UseLaFormaTarjeta } from './errores-de-pago-con-tarjeta.js';
import type { FormaDePago } from './pagos.js';
import { retencionPorDescontar } from './registro-de-pago.js';

/** Los tipos de cuenta de Bancos que importan aquí. */
export type TipoDeCuentaDelPago = 'monetaria' | 'ahorro' | 'tarjeta_de_credito';

/**
 * La cuenta de una nota de débito de siempre no es una tarjeta: los cargos de una tarjeta van con la forma `tarjeta`.
 * @throws UseLaFormaTarjeta
 */
export function exigirCuentaQueNoEsTarjeta(tipo: TipoDeCuentaDelPago | null): void {
  if (tipo === 'tarjeta_de_credito') throw new UseLaFormaTarjeta();
}

/**
 * La cuenta de la forma `tarjeta` es una tarjeta de crédito. Una cuenta que Bancos no ofrece (inactiva o ajena) es de
 * Bancos: él la rechaza al registrar el cargo.
 * @throws CuentaDelPagoNoEsTarjeta
 */
export function exigirTarjeta(tipo: TipoDeCuentaDelPago | null): void {
  if (tipo !== null && tipo !== 'tarjeta_de_credito') throw new CuentaDelPagoNoEsTarjeta();
}

/**
 * La fecha del pago con tarjeta es la del consumo: no pasa de hoy (el piso de las fechas mínimas del pago lo exige
 * `exigirFechaDelPago`).
 * @throws FechaDeConsumoFutura
 */
export function exigirFechaDeConsumo(fecha: string, hoy: string): void {
  if (fecha > hoy) throw new FechaDeConsumoFutura();
}

const AVISO_DE_IVA =
  'Pagada con tarjeta, la retención de IVA la practica el emisor de la tarjeta: no registre retención de IVA en esta factura. Revise con su contador y, si la registró, corríjala en Libro de compras antes de pagar.';

const AVISO_DE_ISR =
  'La forma tarjeta no descuenta retenciones: el emisor cobrará el total de la factura. Revise con su contador si debe retener; si no, corrija la retención en Libro de compras antes de pagar.';

/**
 * Los avisos de retención de un pago con tarjeta, separados por impuesto (diseño TC §4.6, P-2 b). El pago no descuenta
 * ninguna retención: con tarjeta, la de IVA la practica el emisor y la de ISR del régimen opcional simplificado no la
 * practica nadie. Un aviso por impuesto, aunque varios cargos tengan retención, y el de IVA va primero. La retención de
 * factura especial es de la empresa y no depende de cómo se pague.
 */
export function avisosDeRetencionConTarjeta(retenciones: readonly RetencionDelLibro[]): string[] {
  const conIva = retenciones.some(({ impuesto, regla }) => impuesto === 'iva' && regla !== 'iva_factura_especial');
  const conIsr = retenciones.some(({ impuesto, regla }) => impuesto === 'isr' && regla === 'isr_opcional_simplificado');
  return [...(conIva ? [AVISO_DE_IVA] : []), ...(conIsr ? [AVISO_DE_ISR] : [])];
}

/** La retención que descuenta un pago: la de `retencionPorDescontar`, salvo con tarjeta, que no descuenta ninguna. */
export function retencionDelPago(forma: FormaDePago, documento: DocumentoPorPagar, yaDescontada: boolean): number {
  return forma === 'tarjeta' ? 0 : retencionPorDescontar(documento, yaDescontada);
}
