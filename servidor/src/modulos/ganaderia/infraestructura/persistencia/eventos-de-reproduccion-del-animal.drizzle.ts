import { count, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { partos, lactancias } from './partos.tablas.js';
import { diagnosticos, servicios } from './servicios.tablas.js';

/**
 * Si el animal tiene algún evento de reproducción propio (servicios, diagnósticos, partos o lactancias): con ellos ya
 * tiene historia y no se elimina (las llaves lo borrarían en cascada, sin rastro).
 */
export async function tieneEventosDeReproduccion(animalId: string): Promise<boolean> {
  const tx = transaccionEnCurso();
  const [servicio] = await tx.select({ n: count() }).from(servicios).where(eq(servicios.hembraId, animalId));
  const [diagnostico] = await tx.select({ n: count() }).from(diagnosticos).where(eq(diagnosticos.hembraId, animalId));
  const [parto] = await tx.select({ n: count() }).from(partos).where(eq(partos.madreId, animalId));
  const [lactancia] = await tx.select({ n: count() }).from(lactancias).where(eq(lactancias.hembraId, animalId));
  return [servicio, diagnostico, parto, lactancia].some((fila) => (fila?.n ?? 0) > 0);
}
