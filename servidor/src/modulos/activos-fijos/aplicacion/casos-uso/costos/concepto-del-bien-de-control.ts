import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Activo } from '../../../dominio/activo.js';
import { ConceptoDeGastoNoAplica, ConceptoDeGastoRequerido } from '../../../dominio/errores-de-salida.js';
import { exigirConceptoOfrecido } from '../bandeja/situacion-de-salida.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';

interface CostoQueLlega {
  activo: Activo;
  conceptoDeGastoId: string | null;
  /** El costo está en la puente o se escribe a mano: una nota sin marca no lo pide. */
  necesitaConcepto: boolean;
}

/**
 * El concepto de gasto de un costo que va a un activo: solo los bienes de control lo llevan, porque su costo es gasto.
 * Con Contabilidad activa es obligatorio.
 * @throws ConceptoDeGastoNoAplica, ConceptoDeGastoRequerido o ConceptoDeGastoNoValido.
 */
export async function conceptoDelCosto(
  { conceptos, inicioContable }: DependenciasDeCostos,
  operador: Operador,
  { activo, conceptoDeGastoId, necesitaConcepto }: CostoQueLlega,
): Promise<string | null> {
  if (activo.instantanea().tipoDeRegistro !== 'bien_de_control') {
    if (conceptoDeGastoId) throw new ConceptoDeGastoNoAplica();
    return null;
  }
  if (conceptoDeGastoId) await exigirConceptoOfrecido(conceptos, conceptoDeGastoId);
  else if (necesitaConcepto && (await inicioContable.obtener(operador))) throw new ConceptoDeGastoRequerido();
  return conceptoDeGastoId;
}
