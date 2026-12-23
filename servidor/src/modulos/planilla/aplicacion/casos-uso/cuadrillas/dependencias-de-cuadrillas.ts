import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import type { PreparadorDeCuadrilla } from '../../preparador-de-cuadrilla.js';
import type {
  ConsultasDeCuadrillas,
  PoliticasDeCuadrillas,
  RepositorioDeCuadrillas,
  RepositorioDeJornadas,
} from '../../puertos/puertos-de-cuadrillas.js';

export interface DependenciasDeCuadrillas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  repositorio: RepositorioDeCuadrillas;
  consultas: ConsultasDeCuadrillas;
  jornadas: RepositorioDeJornadas;
  preparador: PreparadorDeCuadrilla;
  politicas: PoliticasDeCuadrillas;
}

export const RECURSO_DE_CUADRILLAS = 'planilla.cuadrillas';

export type { Operador };

/** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
export async function cuadrillaExistente(repositorio: RepositorioDeCuadrillas, id: string): Promise<Cuadrilla> {
  const cuadrilla = await repositorio.buscar(Identificador.desde(id));
  if (!cuadrilla) throw new RecursoNoEncontrado('La cuadrilla');
  return cuadrilla;
}
