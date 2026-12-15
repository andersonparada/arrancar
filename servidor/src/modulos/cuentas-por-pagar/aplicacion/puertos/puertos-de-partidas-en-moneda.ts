import type { OperacionConTipoPorRevisar } from '../../../core/contratos/multimoneda.contratos.js';
import type { HechoDeLiquidacion } from '../../dominio/liquidaciones-del-mes.js';
import type { DocumentoEnMoneda } from '../../dominio/partida-en-moneda.js';

/** De qué empresa y entre qué días se pregunta (`AAAA-MM-DD`, ambos incluidos). */
export interface RangoDeLaPregunta {
  empresaId: string;
  desde: string;
  hasta: string;
  /** La fecha de inicio de la empresa (decide desde cuándo cuenta un documento del libro); `null` si aún no tiene. */
  fechaDeInicio: string | null;
}

/**
 * Lo que Cuentas por pagar ya guarda de sus documentos en moneda extranjera, para las preguntas de Multimoneda
 * (`docs/modulos/diseno-multimoneda.md` §9.2). Corre dentro de la transacción de quien pregunta. Nada calcula diferenciales.
 */
export interface ConsultasDePartidasEnMoneda {
  /** Los documentos en moneda extranjera que cuentan al último día del rango, con su saldo en esa fecha. */
  documentosAlFinal(rango: RangoDeLaPregunta): Promise<DocumentoEnMoneda[]>;
  /** Los documentos extranjeros anulados dentro del rango que ya contaban al inicio: su saldo pendiente se liquida como `anulacion`. */
  anuladosEnElRango(rango: RangoDeLaPregunta): Promise<DocumentoEnMoneda[]>;
  /** El saldo en moneda de cada documento extranjero el día anterior al rango (por id; el que no existía no está). */
  saldosAlInicio(rango: RangoDeLaPregunta): Promise<Map<string, number>>;
  /** Pagos, notas, ajustes y reintegros que contaban para el saldo al inicio o cuentan al final del rango. */
  hechosDeLiquidacion(rango: RangoDeLaPregunta): Promise<HechoDeLiquidacion[]>;
  /** Las operaciones propias en moneda extranjera del rango, con el tipo con que se guardaron. */
  operaciones(rango: RangoDeLaPregunta): Promise<OperacionConTipoPorRevisar[]>;
}
