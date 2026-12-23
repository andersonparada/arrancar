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

/**
 * De un día que no ve, la ficha tampoco dice cuál es: quién anotó, cuándo y cuántas personas. La intervención se anota
 * antes y aparte, con su identificador.
 */
const ocultarDiasAjenos = (cambios: CambioDeLaFicha[]): CambioDeLaFicha[] =>
  cambios.map((cambio) =>
    cambio.dia?.cuadrilla === CUADRILLA_FUERA_DE_ALCANCE ? { ...cambio, referenciaId: null } : cambio,
  );

/** Los cambios de la ficha según quién la lee: las jornadas ajenas solo las ve quien aprueba; los días ajenos, nadie. */
export async function loQueSeMuestra(
  jornadas: Pick<JornadasAlAprobar, 'visibles'>,
  cambios: CambioDeLaFicha[],
  puedeAprobar: boolean,
): Promise<CambioDeLaFicha[]> {
  return ocultarDiasAjenos(puedeAprobar ? cambios : await ocultarRepartosAjenos(jornadas, cambios));
}
