import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import type { Cierres } from '../../puertos/cierres.js';
import type { ConsultasDeReportes } from '../../puertos/consultas-de-reportes.js';
import type { LectorDeMesesDeBodega } from '../../puertos/lector-de-meses-de-bodega.js';
import type { LectorDeNombreDeResponsiva } from '../../puertos/lector-de-nombre-de-responsiva.js';

/** Lo que usan los casos de uso de los reportes de Activos fijos (§13): solo lecturas. */
export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  cierres: Pick<Cierres, 'ultimoMesCerrado' | 'primerMesCerrado'>;
  consultas: ConsultasDeReportes;
  cargaInicial: CargaInicial;
  mesesDeBodega: LectorDeMesesDeBodega;
  nombreDeResponsiva: LectorDeNombreDeResponsiva;
}
