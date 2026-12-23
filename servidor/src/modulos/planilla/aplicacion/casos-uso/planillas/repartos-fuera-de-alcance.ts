import type { CambioDeLaFicha } from '../../dto/recibo.dto.js';
import type { JornadasAlAprobar } from '../../puertos/puertos-de-jornadas-al-aprobar.js';

export const CUADRILLA_FUERA_DE_ALCANCE = 'Cuadrilla de otra localidad o grupo';

/**
 * S-3: de una jornada que no ve, quien no puede aprobar lee que se repartió, quién, cuándo y cuántas personas, pero no de
 * qué cuadrilla ni cuál jornada. Los intervinientes se anotan aparte, completos.
 */
export async function ocultarRepartosAjenos(
  jornadas: Pick<JornadasAlAprobar, 'visibles'>,
  cambios: CambioDeLaFicha[],
): Promise<CambioDeLaFicha[]> {
  const ids = cambios.flatMap((c) => (c.reparto && c.referenciaId ? [c.referenciaId] : []));
  const visibles = await jornadas.visibles(ids);
  return cambios.map((cambio) => {
    if (!cambio.reparto || visibles.has(cambio.referenciaId ?? '')) return cambio;
    return {
      ...cambio,
      nombreDelTrabajador: CUADRILLA_FUERA_DE_ALCANCE,
      reparto: { ...cambio.reparto, cuadrilla: CUADRILLA_FUERA_DE_ALCANCE },
      referenciaId: null,
    };
  });
}
