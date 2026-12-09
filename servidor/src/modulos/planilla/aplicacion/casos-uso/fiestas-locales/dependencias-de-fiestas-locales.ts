import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { LocalidadInactiva } from '../../../dominio/errores.js';
import type { FiestaLocal } from '../../../dominio/fiesta-local.js';
import type { ConsultasFiestasLocales } from '../../puertos/consultas-fiestas-locales.js';
import type { RepositorioFiestasLocales } from '../../puertos/repositorio-fiestas-locales.js';

/** Lo que usan los casos de uso de las fiestas locales. */
export interface DependenciasDeFiestasLocales {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioFiestasLocales;
  consultas: ConsultasFiestasLocales;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe, o no es de la empresa o de una localidad que el operador ve. */
export async function fiestaLocalExistente(repositorio: RepositorioFiestasLocales, id: string): Promise<FiestaLocal> {
  const fiestaLocal = await repositorio.buscar(Identificador.desde(id));
  if (!fiestaLocal) throw new RecursoNoEncontrado('La fiesta local');
  return fiestaLocal;
}

/**
 * La localidad debe existir (y verla el operador) y estar activa.
 * @throws RecursoNoEncontrado si no existe o el operador no la ve.
 * @throws LocalidadInactiva si está inactiva.
 */
export async function exigirLocalidadActiva(consultas: ConsultasFiestasLocales, localidadId: string): Promise<void> {
  if (!(await consultas.localidadEstaActiva(localidadId))) throw new LocalidadInactiva();
}
