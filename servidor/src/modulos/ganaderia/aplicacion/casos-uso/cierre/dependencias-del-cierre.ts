import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { EstadoDelCierreDto } from '../../dto/cierre.dto.js';
import type { CierresDeGanaderia } from '../../puertos/cierres-de-ganaderia.js';

/** Lo que usan los casos de uso del cierre de Ganadería. */
export interface DependenciasDelCierre {
  unidadDeTrabajo: UnidadDeTrabajo;
  cierres: CierresDeGanaderia;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** La fecha vigente es la de la última fila del historial (lo más reciente primero). Corre dentro de una unidad de trabajo. */
export async function estadoDelCierre(cierres: CierresDeGanaderia): Promise<EstadoDelCierreDto> {
  const historial = await cierres.historial();
  return { cerradoHasta: historial[0]?.cerradoHasta ?? null, historial };
}
