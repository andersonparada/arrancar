import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Jornalero } from '../../../dominio/jornalero.js';
import type { TercerosVisibles } from '../../puertos/terceros-visibles.js';
import type { ConsultasJornaleros } from '../../puertos/consultas-jornaleros.js';
import type { RepositorioJornaleros } from '../../puertos/repositorio-jornaleros.js';

/** Lo que usan los casos de uso de los jornaleros. */
export interface DependenciasDeJornaleros {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioJornaleros;
  consultas: ConsultasJornaleros;
  auditoria: Auditoria;
  terceros: TercerosVisibles;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function jornaleroExistente(repositorio: RepositorioJornaleros, id: string): Promise<Jornalero> {
  const jornalero = await repositorio.buscar(Identificador.desde(id));
  if (!jornalero) throw new RecursoNoEncontrado('El jornalero');
  return jornalero;
}

/** @throws RecursoNoEncontrado si el tercero no existe o no es de la cuenta de la empresa. */
export async function exigirTercero(terceros: TercerosVisibles, terceroId: string | null): Promise<void> {
  if (terceroId === null) return;
  if (!(await terceros.existe(terceroId))) throw new RecursoNoEncontrado('El tercero');
}
