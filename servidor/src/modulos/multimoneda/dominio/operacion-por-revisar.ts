import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { OperacionConTipoPorRevisar } from '../../core/contratos/multimoneda.contratos.js';

/** El tipo que rige hoy para la fecha de una operación y el día del que sale. */
export interface TipoVigente {
  tipo: TipoDeCambio;
  fechaDelTipo: string;
}

export type MotivoDeRevision = 'tipo_anterior' | 'tipo_distinto_del_vigente';

/** Una operación que conviene revisar, con el tipo vigente hoy para su fecha y lo que cambiaría en quetzales. */
export interface OperacionPorRevisar extends OperacionConTipoPorRevisar {
  motivos: MotivoDeRevision[];
  /** El tipo que rige hoy para la fecha de la operación; `null` si no hay ninguno publicado. */
  tipoVigente: string | null;
  /** Lo que valdría en quetzales con el tipo vigente menos lo guardado; `null` sin tipo vigente. No se corrige nada. */
  diferenciaEnQuetzalesCentavos: number | null;
}

/**
 * Revisa una operación (§8.6): se marca si usó un tipo anterior a su fecha o si difiere del vigente hoy para ella
 * (el Banguat publicó después o soporte corrigió).
 * «Tipo anterior» solo si el tipo vigente hoy es de una fecha posterior a la del tipo usado: en fin de semana o feriado
 * el vigente de una moneda es el último publicado y usarlo no es un error. Devuelve `null` si no hay nada que revisar.
 */
export function revisarOperacion(
  operacion: OperacionConTipoPorRevisar,
  vigenteDelDia: TipoVigente | null,
): OperacionPorRevisar | null {
  if (!vigenteDelDia) return null;
  const { tipo: vigente, fechaDelTipo } = vigenteDelDia;
  const motivos: MotivoDeRevision[] = [];
  if (fechaDelTipo > operacion.fechaDelTipoDeCambio) motivos.push('tipo_anterior');
  if (TipoDeCambio.crear(operacion.tipoDeCambio).escalado !== vigente.escalado) {
    motivos.push('tipo_distinto_del_vigente');
  }
  if (motivos.length === 0) return null;
  return {
    ...operacion,
    motivos,
    tipoVigente: vigente.valor,
    diferenciaEnQuetzalesCentavos:
      vigente.aQuetzales(operacion.montoEnMonedaCentavos) - operacion.montoEnQuetzalesCentavos,
  };
}
