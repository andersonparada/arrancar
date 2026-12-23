import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CargoNoDisponible } from '../../../dominio/errores-de-aplicaciones.js';
import { exigirCargoDelSaldo, type CargoConDeuda } from '../../../dominio/saldo-a-favor.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

/**
 * Bloquea los cargos en orden de id (así no se cruzan dos operaciones) y los lee ya bloqueados con lo que deben.
 * `indices` dice en qué línea vino cada uno, para señalar el campo del error.
 * @throws CargoNoDisponible, RecursoNoEncontrado
 */
export async function cargosConDeuda(
  piezas: { documentos: RepositorioDeDocumentos; consultas: ConsultasDeDocumentos },
  clienteId: string,
  indices: ReadonlyMap<string, number>,
): Promise<Map<string, CargoConDeuda>> {
  const cargos = new Map<string, CargoConDeuda>();
  for (const id of [...indices.keys()].sort()) {
    const indice = indices.get(id)!;
    const documento = await piezas.documentos.buscarPorId(id, true);
    if (!documento) throw new CargoNoDisponible(null, indice);
    exigirCargoDelSaldo(clienteId, documento, indice);
    const fila = await piezas.consultas.buscar(id);
    if (!fila) throw new RecursoNoEncontrado('El documento');
    cargos.set(id, { documento, saldoCentavos: fila.saldoCentavos });
  }
  return cargos;
}
