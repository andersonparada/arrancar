import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Cierres } from '../../puertos/cierres.js';
import type { LectorDeTopes } from '../../puertos/lector-de-topes.js';
import type { LectorDeDepreciacionDelMes } from '../../puertos/depreciacion-del-mes.js';
import type { LectorDeOrigen } from '../../puertos/lector-de-origen.js';
import type { RepositorioCostos } from '../../puertos/repositorio-costos.js';
import type { ActivadorDeActivos } from '../activos/activar-activos.js';
import type { DependenciasDeActivos } from '../activos/dependencias-de-activos.js';

/** Lo que usa la orden que recibe un activo de otro módulo: el alta de un activo, su costo y ponerlo disponible. */
export interface DependenciasDeRecibirDeOrigen extends Pick<
  DependenciasDeActivos,
  'unidadDeTrabajo' | 'repositorio' | 'clases' | 'ubicaciones' | 'cargaInicial' | 'correlativos' | 'prefijo' | 'reloj'
> {
  origen: LectorDeOrigen;
  /** Para sembrar las clases sugeridas si la empresa aún no las tiene (se siembran al listarlas). */
  topes: LectorDeTopes;
  costos: RepositorioCostos;
  activador: Pick<ActivadorDeActivos, 'ejecutar'>;
  publicadorEventos: PublicadorEventos;
}

/** Lo que usa la orden que deshace el alta: el activo, su costo y sus tramos, los cierres y la auditoría. */
export interface DependenciasDeAnularDeOrigen extends Pick<
  DependenciasDeActivos,
  'unidadDeTrabajo' | 'repositorio' | 'consultas' | 'consultasDeCostos' | 'auditoria'
> {
  origen: LectorDeOrigen;
  cierres: Cierres;
}

/** Lo que usa la orden de la depreciación del mes. */
export interface DependenciasDeDepreciacionDelMes {
  unidadDeTrabajo: DependenciasDeActivos['unidadDeTrabajo'];
  cierres: Pick<Cierres, 'ultimoMesCerrado'>;
  lector: LectorDeDepreciacionDelMes;
}
