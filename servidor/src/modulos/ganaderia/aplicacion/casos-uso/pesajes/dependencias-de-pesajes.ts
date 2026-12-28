import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Pesaje } from '../../../dominio/pesaje.js';
import type { PesajeDeLote } from '../../../dominio/pesaje-de-lote.js';
import type { ConsultasPesajes, ConsultasPesajesDeLote } from '../../puertos/consultas-pesajes.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import type { PertenenciasALotes } from '../../puertos/pertenencias-a-lotes.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RepositorioPesajes, RepositorioPesajesDeLote } from '../../puertos/repositorio-pesajes.js';

/** Lo que usan los casos de uso de los pesajes de animales. */
export interface DependenciasDePesajes {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPesajes;
  consultas: ConsultasPesajes;
  animales: RepositorioAnimales;
  jornadas: RepositorioJornadas;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** Lo que usan los casos de uso de los pesajes de lote. */
export interface DependenciasDePesajesDeLote {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPesajesDeLote;
  consultas: ConsultasPesajesDeLote;
  lotes: RepositorioLotes;
  movimientos: RepositorioMovimientosDeLote;
  pertenencias: PertenenciasALotes;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function pesajeExistente(repositorio: RepositorioPesajes, id: string): Promise<Pesaje> {
  const pesaje = await repositorio.buscar(Identificador.desde(id));
  if (!pesaje) throw new RecursoNoEncontrado('El pesaje');
  return pesaje;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function pesajeDeLoteExistente(repositorio: RepositorioPesajesDeLote, id: string): Promise<PesajeDeLote> {
  const pesaje = await repositorio.buscar(Identificador.desde(id));
  if (!pesaje) throw new RecursoNoEncontrado('El pesaje del lote');
  return pesaje;
}
