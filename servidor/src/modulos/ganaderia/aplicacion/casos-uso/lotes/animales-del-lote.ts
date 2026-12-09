import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AnimalParaLote } from '../../../dominio/pertenencia-a-lote.js';
import type { PertenenciasALotes } from '../../puertos/pertenencias-a-lotes.js';

/**
 * Los animales pedidos, sin repetidos, leídos por su repositorio: si alguno no existe o es de una finca que el
 * operador no ve, el error es el mismo.
 * @throws RecursoNoEncontrado si falta alguno.
 */
export async function animalesPedidos(pertenencias: PertenenciasALotes, ids: string[]): Promise<AnimalParaLote[]> {
  const unicos = [...new Set(ids)];
  const encontrados = await pertenencias.animalesParaLote(unicos);
  if (encontrados.length !== unicos.length) throw new RecursoNoEncontrado('Uno de los animales');
  return encontrados;
}
