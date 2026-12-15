import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Suministro } from '../../../dominio/suministro.js';
import type { ConsultasSuministros } from '../../puertos/consultas-suministros.js';
import type { InventarioDeGanaderia } from '../../puertos/inventario-de-ganaderia.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioSuministros } from '../../puertos/repositorio-suministros.js';

/** Lo que usan los casos de uso de los suministros de alimento. */
export interface DependenciasDeSuministros {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioSuministros;
  consultas: ConsultasSuministros;
  lotes: RepositorioLotes;
  inventario: InventarioDeGanaderia;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function suministroExistente(repositorio: RepositorioSuministros, id: string): Promise<Suministro> {
  const suministro = await repositorio.buscar(Identificador.desde(id));
  if (!suministro) throw new RecursoNoEncontrado('El suministro');
  return suministro;
}
