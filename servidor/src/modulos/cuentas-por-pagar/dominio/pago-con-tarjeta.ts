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

/** Textos del contador (dictamen de Multimoneda, U-5, 2026-12-09). */
const AVISO_DE_IVA =
  'Pago con tarjeta: la retención del IVA de esta factura la practica la operadora de la tarjeta al proveedor, no su empresa. No le retenga IVA ni emita constancia por esta factura. Si ya registró la retención en Libro de compras, quítela antes de pagar; si ya emitió la constancia en Retenciones Web, anúlela allí. Consulte a su contador.';

const AVISO_DE_ISR =
  'La tarjeta no descuenta retenciones: el proveedor recibirá el total. La retención del ISR sigue siendo obligación de su empresa (la operadora de la tarjeta no la hace). Antes de pagar con tarjeta, acuerde con el proveedor cómo se le descontará o consulte a su contador.';

/** Texto neutral hasta cotejar con el reglamento si la operadora también sustituye la retención del 5 % al pequeño contribuyente. */
const AVISO_DE_PEQUENO_CONTRIBUYENTE =
  'Pago con tarjeta: revise con su contador si debe retener el IVA de esta factura.';

const REGLAS_DE_IVA_QUE_NO_PRACTICA_LA_OPERADORA = ['iva_factura_especial', 'iva_pequeno_contribuyente'];

/**
 * Los avisos de retención de un pago con tarjeta, separados por impuesto (diseño TC §4.6, P-2 b y U-5). El pago no descuenta
 * ninguna retención: con tarjeta, la de IVA la practica la operadora y la de ISR del régimen opcional simplificado no la
 * practica nadie. Un aviso por caso, aunque varios cargos tengan retención, y el de IVA va primero. La retención de
 * factura especial es de la empresa y no depende de cómo se pague (no lleva aviso de IVA); la del 5 % al pequeño
 * contribuyente lleva un aviso neutral.
 */
export function avisosDeRetencionConTarjeta(retenciones: readonly RetencionDelLibro[]): string[] {
  const deIva = retenciones.filter(({ impuesto }) => impuesto === 'iva');
  const conIva = deIva.some(({ regla }) => !REGLAS_DE_IVA_QUE_NO_PRACTICA_LA_OPERADORA.includes(regla ?? ''));
  const conPequeno = deIva.some(({ regla }) => regla === 'iva_pequeno_contribuyente');
  const conIsr = retenciones.some(({ impuesto, regla }) => impuesto === 'isr' && regla === 'isr_opcional_simplificado');
  return [
    ...(conIva ? [AVISO_DE_IVA] : []),
    ...(conPequeno ? [AVISO_DE_PEQUENO_CONTRIBUYENTE] : []),
    ...(conIsr ? [AVISO_DE_ISR] : []),
  ];
}

/** La retención que descuenta un pago: la de `retencionPorDescontar`, salvo con tarjeta, que no descuenta ninguna. */
export function retencionDelPago(forma: FormaDePago, documento: DocumentoPorPagar, yaDescontada: boolean): number {
  return forma === 'tarjeta' ? 0 : retencionPorDescontar(documento, yaDescontada);
}
