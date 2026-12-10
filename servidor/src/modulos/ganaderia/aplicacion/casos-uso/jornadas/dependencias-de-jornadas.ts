import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Jornada } from '../../../dominio/jornada.js';
import type { ConsultasJornadas } from '../../puertos/consultas-jornadas.js';
import type { FuenteDeEventosDeJornada, PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { LocalidadesVisibles } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';

/** Lo que usan los casos de uso de las jornadas. */
export interface DependenciasDeJornadas {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioJornadas;
  consultas: ConsultasJornadas;
  lotes: RepositorioLotes;
  localidades: LocalidadesVisibles;
  auditoria: Auditoria;
  reloj: Reloj;
  permisos: PermisosDelOperador;
  /** Las clases de evento que se capturan en jornadas; cada paso que crea una suma la suya. */
  fuentesDeEventos: readonly FuenteDeEventosDeJornada[];
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function jornadaExistente(repositorio: RepositorioJornadas, id: string): Promise<Jornada> {
  const jornada = await repositorio.buscar(Identificador.desde(id));
  if (!jornada) throw new RecursoNoEncontrado('La jornada');
  return jornada;
}
