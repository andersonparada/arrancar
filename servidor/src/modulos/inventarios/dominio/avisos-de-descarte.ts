import type { CausaDeDescarteDeCompra } from '../../core/contratos/libro-de-compras-inventario.contratos.js';
import { fechaLegible } from './fechas.js';
import { esCompraAnterior, esNotaDeCredito, type LineaDeCompra } from './linea-de-compra.js';
import { estaFueraDePlazo, type PlazoDeSaldoInicial } from './pregunta-de-causa.js';

/** V-8: la línea deja de ser inventario en el libro y vuelve a ser gasto con su concepto. */
export const AVISO_DE_DESCARTE =
  'La línea dejará de ser inventario en el Libro de compras: vuelve a gasto con su concepto. Si en realidad era un bien de uso, la marca de activo fijo no se pone desde aquí: se corrige en el libro (anular y registrar de nuevo, si importa la casilla del SAT-2237).';

export const AVISO_DE_DESCARTE_EN_SALDOS_INICIALES =
  'La línea dejará de ser inventario en el Libro de compras y no vuelve a ser gasto, porque ya está en los saldos iniciales. Si lleva la contabilidad aquí, su monto queda en «Apertura por regularizar» hasta que su contador lo salde.';

const AVISO_DE_DEVOLUCION_DE_FACTURA_CONTADA =
  'Si recibe esta línea, quite la mercadería del saldo inicial: si no, contaría dos veces. El saldo inicial solo se corrige con la carga inicial abierta; si no la va a reabrir, deje la línea descartada.';

const AVISO_DE_DEVOLUCION_DE_NOTA_CONTADA =
  'Si aplica esta nota, revise que el saldo inicial no la traiga ya rebajada: contaría dos veces.';

const AVISO_SIN_SALDOS_INICIALES =
  'La empresa no tiene saldos iniciales de inventario. Cargue ese saldo o devuelva la línea a la bandeja: si no, su costo no quedaría contado en ningún lado.';

/** Una nota de crédito vigente de la factura: si tiene una línea sin marca y si alguna está descartada con la marca quitada. */
export interface NotaDeLaFactura {
  documento: string;
  sinMarca: boolean;
  descartada: boolean;
}

/** Lo que se sabe cuando la causa es «Ya está en los saldos iniciales». */
export interface EntornoDeSaldosIniciales {
  plazo: PlazoDeSaldoInicial;
  haySaldosIniciales: boolean;
  /** Las notas sin marca que se avisan (ninguna si la empresa apagó el aviso). */
  notas: readonly NotaDeLaFactura[];
}

export interface DescarteHecho {
  linea: Pick<LineaDeCompra, 'tipoDeDocumento' | 'fechaEmision'>;
  quitoLaMarca: boolean;
  /** Solo con la causa `saldos_iniciales`. */
  saldosIniciales: EntornoDeSaldosIniciales | null;
}

const avisoDeNotaSinMarcaEnFactura = (documento: string): string =>
  `Esta factura tiene la nota de crédito ${documento} sin marca de inventario: rebajó el gasto y no el inventario. Avise a su contador para que pase ese monto a «Apertura por regularizar».`;

/** A-1: la compra posterior se marcó como ya contada pasado el plazo. */
function avisoFueraDePlazo(linea: DescarteHecho['linea'], { fechaDeInicio, meses }: PlazoDeSaldoInicial): string {
  const esNota = esNotaDeCredito(linea);
  const sujeto = esNota ? 'La nota de crédito' : 'La compra';
  const despues =
    meses === 0
      ? ''
      : `, más de ${meses} ${meses === 1 ? 'mes' : 'meses'} después del inicio de la empresa (${fechaLegible(fechaDeInicio)})`;
  const confirme = esNota ? 'el saldo inicial ya la traía rebajada' : 'ya estaba en el saldo inicial';
  return `${sujeto} es del ${fechaLegible(linea.fechaEmision)}${despues}. Confirme que ${confirme}; si no, devuélvala a la bandeja y descártela sin marcar la casilla.`;
}

/** A-1 y A-2, solo de una compra posterior al inicio. */
function avisosDeCompraPosterior(linea: DescarteHecho['linea'], saldos: EntornoDeSaldosIniciales): string[] {
  if (esCompraAnterior(linea, saldos.plazo.fechaDeInicio)) return [];
  const fuera = estaFueraDePlazo(linea.fechaEmision, saldos.plazo);
  return [
    ...(fuera ? [avisoFueraDePlazo(linea, saldos.plazo)] : []),
    ...(saldos.haySaldosIniciales ? [] : [AVISO_SIN_SALDOS_INICIALES]),
  ];
}

/** A-1 a A-3 de «ya está en los saldos iniciales»: sirven para la línea entera y para su resto. */
export function avisosDeSaldosInicialesDeLaLinea(
  linea: DescarteHecho['linea'],
  saldosIniciales: EntornoDeSaldosIniciales,
): string[] {
  const sinMarca = esNotaDeCredito(linea) ? [] : saldosIniciales.notas.filter((nota) => nota.sinMarca);
  return [
    ...avisosDeCompraPosterior(linea, saldosIniciales),
    ...sinMarca.map((nota) => avisoDeNotaSinMarcaEnFactura(nota.documento)),
  ];
}

/** Ninguno impide guardar: el aviso de base y, si ya está en los saldos iniciales, A-1 a A-3. */
export function avisosDelDescarte({ linea, quitoLaMarca, saldosIniciales }: DescarteHecho): string[] {
  if (!quitoLaMarca) return [];
  if (!saldosIniciales) return [AVISO_DE_DESCARTE];
  return [AVISO_DE_DESCARTE_EN_SALDOS_INICIALES, ...avisosDeSaldosInicialesDeLaLinea(linea, saldosIniciales)];
}

export interface DevolucionHecha {
  linea: Pick<LineaDeCompra, 'tipoDeDocumento'>;
  causa: CausaDeDescarteDeCompra | null;
  notas: readonly NotaDeLaFactura[];
}

/** Al devolver: que no cuente dos veces con el saldo inicial y, en una factura, A-4 por cada nota que sigue descartada. */
export function avisosDeLaDevolucion({ linea, causa, notas }: DevolucionHecha): string[] {
  const esNota = esNotaDeCredito(linea);
  const contada = esNota ? AVISO_DE_DEVOLUCION_DE_NOTA_CONTADA : AVISO_DE_DEVOLUCION_DE_FACTURA_CONTADA;
  const descartadas = esNota ? [] : notas.filter((nota) => nota.descartada);
  return [
    ...(causa === 'saldos_iniciales' ? [contada] : []),
    ...descartadas.map(
      (nota) =>
        `Esta factura tiene la nota de crédito ${nota.documento} descartada. Devuélvala también a la bandeja: si no, la mercadería quedaría con un costo mayor al real.`,
    ),
  ];
}
