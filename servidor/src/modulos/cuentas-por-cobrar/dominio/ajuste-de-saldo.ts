import { etiquetaDe, type DocumentoPorCobrar } from './documento-por-cobrar.js';
import { AjusteMayorQueElSaldo, DiferenciaMenorSobreElTope, MontoDeAjusteInvalido } from './errores-de-saldos.js';

/** La baja del saldo de un cargo por una diferencia menor (§6.8 de cartera). Dinero en centavos. */
export interface AjusteDeSaldo {
  id: string;
  clienteId: string;
  documentoId: string;
  montoCentavos: number;
  fecha: string;
  causa: string;
  motivo: string;
  /** El cobro del que nació, si fue al cobrar. */
  cobroId: string | null;
  estado: 'vigente' | 'anulado';
}

export type AjusteNuevo = Omit<AjusteDeSaldo, 'estado' | 'causa'>;

/** Lo que se mira para aceptar una diferencia menor sobre un cargo. */
export interface DiferenciaPedida {
  documento: DocumentoPorCobrar;
  montoCentavos: number;
  /** Lo que todavía debe el cargo (sin esta diferencia). */
  saldoCentavos: number;
  /** Las diferencias menores vigentes que el cargo ya tiene. */
  ajustadoCentavos: number;
  topeCentavos: number;
  /** El campo de la petición al que se le atribuye el error. */
  campo: string;
}

/**
 * La diferencia es mayor que cero, cabe en el saldo y, sumada a las que el cargo ya tiene, no pasa del tope de la
 * empresa (así no se vacía un cargo de a poquitos). No sustituye la nota de crédito.
 * @throws MontoDeAjusteInvalido, AjusteMayorQueElSaldo, DiferenciaMenorSobreElTope
 */
export function exigirDiferenciaMenor(pedida: DiferenciaPedida): void {
  const { montoCentavos, saldoCentavos, ajustadoCentavos, topeCentavos, documento, campo } = pedida;
  if (montoCentavos <= 0) throw new MontoDeAjusteInvalido(campo);
  if (montoCentavos > saldoCentavos) throw new AjusteMayorQueElSaldo(etiquetaDe(documento), saldoCentavos);
  if (montoCentavos + ajustadoCentavos > topeCentavos) {
    throw new DiferenciaMenorSobreElTope(topeCentavos, ajustadoCentavos);
  }
}
