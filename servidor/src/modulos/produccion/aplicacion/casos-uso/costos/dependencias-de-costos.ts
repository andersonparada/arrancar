import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { FechasAbiertas } from '../../puertos/fechas-abiertas.js';
import type { InventarioParaOrdenes } from '../../puertos/inventario-para-ordenes.js';
import type { RepositorioDeCostos } from '../../puertos/repositorio-de-costos.js';

export const RECURSO_DE_COSTOS = 'produccion.costos';

export interface DependenciasDeCostos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  publicadorDeEventos: PublicadorEventos;
  costos: RepositorioDeCostos;
  inventario: InventarioParaOrdenes;
  fechas: FechasAbiertas;
}
