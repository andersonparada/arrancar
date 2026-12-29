import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Receta } from '../../../dominio/receta.js';
import type { ConsultasDeRecetas } from '../../puertos/consultas-de-recetas.js';
import type { InventarioParaRecetas } from '../../puertos/inventario-para-recetas.js';
import type { RepositorioDeRecetas } from '../../puertos/repositorio-de-recetas.js';
import type { VentasParaRecetas } from '../../puertos/ventas-para-recetas.js';

export const RECURSO_DE_RECETAS = 'produccion.recetas';

export interface DependenciasDeRecetas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  repositorio: RepositorioDeRecetas;
  consultas: ConsultasDeRecetas;
  inventario: InventarioParaRecetas;
  ventas: VentasParaRecetas;
}

/** Toma el candado de las recetas y busca una: todo cambio empieza así. */
export async function recetaParaCambiar(repositorio: RepositorioDeRecetas, id: string): Promise<Receta> {
  await repositorio.bloquearRecetas();
  const receta = await repositorio.buscar(id);
  if (!receta) throw new RecursoNoEncontrado('La receta');
  return receta;
}
