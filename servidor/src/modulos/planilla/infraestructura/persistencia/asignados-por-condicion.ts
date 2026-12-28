import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConceptoAsignado, ConceptoDeCalculo } from '../../dominio/calculo/entrada.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';

/** Lo que cada condición tiene asignado, por id de condición, con el concepto del catálogo. */
export async function asignadosPorCondicion(
  condicionIds: string[],
  catalogo: ReadonlyMap<string, ConceptoDeCalculo>,
): Promise<Map<string, ConceptoAsignado[]>> {
  const resultado = new Map<string, ConceptoAsignado[]>();
  if (condicionIds.length === 0) return resultado;
  const filas = await transaccionEnCurso()
    .select()
    .from(conceptosDeCondicion)
    .where(inArray(conceptosDeCondicion.condicionId, condicionIds));
  for (const fila of filas) {
    const concepto = catalogo.get(fila.conceptoId);
    if (concepto === undefined) continue;
    const asignado = { concepto, valor: fila.valor, cantidad: fila.cantidad, consentimientoEn: fila.consentimientoEn };
    resultado.set(fila.condicionId, [...(resultado.get(fila.condicionId) ?? []), asignado]);
  }
  return resultado;
}
