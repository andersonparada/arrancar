import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Fierro } from '../../../dominio/fierro.js';
import type { ConsultasFierros } from '../../puertos/consultas-fierros.js';
import type { RepositorioFierros } from '../../puertos/repositorio-fierros.js';

/** Lo que usan los casos de uso de los fierros. */
export interface DependenciasDeFierros {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioFierros;
  consultas: ConsultasFierros;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function fierroExistente(repositorio: RepositorioFierros, id: string): Promise<Fierro> {
  const fierro = await repositorio.buscar(Identificador.desde(id));
  if (!fierro) throw new RecursoNoEncontrado('El fierro');
  return fierro;
}
