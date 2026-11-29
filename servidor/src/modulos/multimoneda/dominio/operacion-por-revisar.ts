import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { OperacionConTipoPorRevisar } from '../../core/contratos/multimoneda.contratos.js';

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
 * (el Banguat publicó después o soporte corrigió). Devuelve `null` si no hay nada que revisar.
 */
export function revisarOperacion(
  operacion: OperacionConTipoPorRevisar,
  vigente: TipoDeCambio | null,
): OperacionPorRevisar | null {
  const motivos: MotivoDeRevision[] = [];
  if (operacion.fechaDelTipoDeCambio < operacion.fecha) motivos.push('tipo_anterior');
  const usado = TipoDeCambio.crear(operacion.tipoDeCambio);
  if (vigente && usado.escalado !== vigente.escalado) motivos.push('tipo_distinto_del_vigente');
  if (motivos.length === 0) return null;
  return {
    ...operacion,
    motivos,
    tipoVigente: vigente?.valor ?? null,
    diferenciaEnQuetzalesCentavos: vigente
      ? vigente.aQuetzales(operacion.montoEnMonedaCentavos) - operacion.montoEnQuetzalesCentavos
      : null,
  };
}
