import { asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FormaLeida } from '../../aplicacion/puertos/puertos-de-dias.js';
import { formasDeLabor, labores } from './labores.tablas.js';

/** Primero las labores y después las formas, cada una por `id`, para no cruzarse con quien cambia un precio. */
async function tomar(formaIds: string[]): Promise<void> {
  const tx = transaccionEnCurso();
  const suyas = tx.select({ id: formasDeLabor.laborId }).from(formasDeLabor).where(inArray(formasDeLabor.id, formaIds));
  await tx
    .select({ id: labores.id })
    .from(labores)
    .where(inArray(labores.id, suyas))
    .orderBy(asc(labores.id))
    .for('share');
  await tx
    .select({ id: formasDeLabor.id })
    .from(formasDeLabor)
    .where(inArray(formasDeLabor.id, formaIds))
    .orderBy(asc(formasDeLabor.id))
    .for('share');
}

const columnas = {
  id: formasDeLabor.id,
  labor: labores.nombre,
  laborId: labores.id,
  destinoDelCosto: labores.destinoDelCosto,
  variante: formasDeLabor.variante,
  forma: formasDeLabor.forma,
  unidad: formasDeLabor.unidad,
  usaJornalDeLaPersona: formasDeLabor.usaJornalDeLaPersona,
  seSumaAlDia: formasDeLabor.seSumaAlDia,
  conceptoId: formasDeLabor.conceptoId,
  peligrosa: labores.peligrosa,
  actividad: labores.actividad,
  formaActiva: formasDeLabor.activo,
  laborActiva: labores.activo,
};

/** Las formas de las tarjetas, ya tomadas: nadie las cambia hasta que se guarde el día. */
export async function tomarFormas(formaIds: string[]): Promise<Map<string, FormaLeida>> {
  if (formaIds.length === 0) return new Map();
  await tomar(formaIds);
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(formasDeLabor)
    .innerJoin(labores, eq(labores.id, formasDeLabor.laborId))
    .where(inArray(formasDeLabor.id, formaIds));
  return new Map(
    filas.map(({ formaActiva, laborActiva, ...forma }) => [forma.id, { ...forma, activa: formaActiva && laborActiva }]),
  );
}
