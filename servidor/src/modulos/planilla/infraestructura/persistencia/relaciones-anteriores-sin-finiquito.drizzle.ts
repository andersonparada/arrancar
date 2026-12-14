import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;

/** Las relaciones terminadas de las personas dadas, con su persona y su fecha de fin. */
async function terminadasDe(personas: string[]) {
  return transaccionEnCurso()
    .select({
      id: relacionesLaborales.id,
      trabajadorId: relacionesLaborales.trabajadorId,
      fin: relacionesLaborales.fechaDeFin,
    })
    .from(relacionesLaborales)
    .where(and(inArray(relacionesLaborales.trabajadorId, personas), isNotNull(relacionesLaborales.fechaDeFin)));
}

/** De esas relaciones, las que tienen un finiquito vigente. */
async function conFiniquitoVigente(relacionIds: string[]): Promise<Set<string>> {
  if (relacionIds.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ relacionId: recibos.relacionId })
    .from(recibos)
    .where(
      and(eq(recibos.tipoDePlanilla, 'finiquito'), eq(recibos.vigente, true), inArray(recibos.relacionId, relacionIds)),
    );
  return new Set(filas.map(({ relacionId }) => relacionId));
}

/**
 * Las relaciones (de las dadas) cuya persona tuvo antes otra relación ya terminada que nunca se liquidó: el finiquito de
 * la nueva lo avisa para que no se pierda la anterior (`relacion_anterior_sin_finiquito`).
 */
export async function relacionesAnterioresSinFiniquito(filas: FilaDeRelacion[]): Promise<Set<string>> {
  if (filas.length === 0) return new Set();
  const terminadas = await terminadasDe([...new Set(filas.map(({ trabajadorId }) => trabajadorId))]);
  const liquidadas = await conFiniquitoVigente(terminadas.map(({ id }) => id));
  const sinLiquidar = terminadas.filter(({ id, fin }) => fin !== null && !liquidadas.has(id));
  const conAnterior = filas.filter((fila) =>
    sinLiquidar.some(({ trabajadorId, fin }) => trabajadorId === fila.trabajadorId && fin! < fila.fechaDeInicio),
  );
  return new Set(conAnterior.map(({ id }) => id));
}
