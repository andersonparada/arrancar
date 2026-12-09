import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import type { OrigenDeLasHojas } from '../formatos-de-cheque/origen-de-las-hojas.js';

/**
 * El formato de una chequera con sus tres capas (`GET /bancos/chequeras/:id/formato`): la versión de la base, los
 * ajustes de la cuenta y el ajuste fino, el resultado, de qué capa sale cada hoja, su huella y si está probado.
 */
export interface FormatoDeLaChequeraDto {
  chequeraId: string;
  /** El nombre del formato de la cuenta, o el de la base si la chequera la usa directa. */
  nombre: string;
  base: { clave: string; version: number };
  capas: {
    base: FormatoDeCheque;
    ajustesDeLaCuenta: Record<string, unknown>;
    ajusteDeLaChequera: Record<string, unknown>;
  };
  /** Base + cuenta + chequera: lo que se imprime. */
  resuelto: FormatoDeCheque;
  /** De qué capa sale cada hoja del resuelto: `beneficiario.xMm` → `chequera`. */
  origenes: OrigenDeLasHojas;
  huella: string;
  probado: boolean;
  /** Por qué no está probado; `null` si lo está. */
  motivoSinProbar: string | null;
  /** Hojas del ajuste fino que ya no tienen dónde aplicarse: el editor ofrece quitarlas. */
  huerfanos: string[];
  /** Versión nueva de la base, base retirada y ajuste huérfano; no bloquean. */
  avisos: string[];
}
