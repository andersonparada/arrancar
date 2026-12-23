import type { CambioDeLaFicha } from '../../dto/recibo.dto.js';
import type { Intervencion } from '../../puertos/puertos-de-planillas.js';

/** Cada cambio de la ficha como interviniente de la planilla (S1): quien lo hizo no puede aprobarla. */
export function intervencionesDeCambios(planillaId: string, cambios: readonly CambioDeLaFicha[]): Intervencion[] {
  return cambios.map((cambio) => ({
    planillaId,
    usuarioId: cambio.usuarioId,
    papel: cambio.papel,
    referenciaId: (cambio.referenciaId ?? cambio.trabajadorId)!,
    localidadId: cambio.localidadId,
  }));
}
