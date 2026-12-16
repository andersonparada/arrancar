import { and, asc, eq, inArray, isNotNull, max, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CostosParaDividir } from '../../aplicacion/puertos/divisiones.js';
import type { CostoDeRubro } from '../../dominio/traslado-de-costos.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { asignaciones } from './asignaciones.tablas.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { ajustesDeDivision, renglonesDeAjusteDeDivision } from './ajustes-de-division.tablas.js';
import { renglonesDeDivision } from './divisiones-de-ciclo.tablas.js';
import { labores } from './labores.tablas.js';

/** Lo que la división lee del auxiliar de costos y de lo registrado en un ciclo; la RLS limita empresa y localidad. */
export class CostosParaDividirDrizzle implements CostosParaDividir {
  async ultimaFecha(cicloId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: max(costosDelCiclo.fecha) })
      .from(costosDelCiclo)
      .where(eq(costosDelCiclo.cicloId, cicloId));
    return fila?.fecha ?? null;
  }

  /** Cosechas vigentes del ciclo, aunque su costo sea cero y no dejen fila en el auxiliar; se leen sin el alcance de bodegas. */
  async hayCosechas(cicloId: string): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute(
      sql`select cultivos.ciclo_con_cosechas(${cicloId}::uuid) as hay`,
    );
    return (resultado.rows[0] as { hay: boolean } | undefined)?.hay === true;
  }

  async acumuladoPorRubro(cicloId: string): Promise<CostoDeRubro[]> {
    const filas = await transaccionEnCurso()
      .select({ rubroId: costosDelCiclo.rubroId, centavos: sql<string>`sum(round(${costosDelCiclo.monto} * 100))` })
      .from(costosDelCiclo)
      .where(
        and(
          eq(costosDelCiclo.cicloId, cicloId),
          inArray(costosDelCiclo.origen, [...ORIGENES_DE_CARGO]),
          isNotNull(costosDelCiclo.rubroId),
        ),
      )
      .groupBy(costosDelCiclo.rubroId)
      .orderBy(asc(costosDelCiclo.rubroId));
    return filas.map((fila) => ({ rubroId: fila.rubroId as string, centavos: Number(fila.centavos) }));
  }

  async tieneMovimientosPropios(cicloId: string, divisionId: string): Promise<boolean> {
    return (await this.auxiliarAjeno(cicloId, divisionId)) || (await this.registrosDelCiclo(cicloId));
  }

  /** Si el auxiliar del ciclo tiene alguna fila que no sea del traslado de esta división. */
  private async auxiliarAjeno(cicloId: string, divisionId: string): Promise<boolean> {
    const bd = transaccionEnCurso();
    const deLaDivision = bd
      .select({ id: renglonesDeDivision.id })
      .from(renglonesDeDivision)
      .where(eq(renglonesDeDivision.divisionId, divisionId));
    const deLosAjustes = bd
      .select({ id: renglonesDeAjusteDeDivision.id })
      .from(renglonesDeAjusteDeDivision)
      .innerJoin(ajustesDeDivision, eq(renglonesDeAjusteDeDivision.ajusteId, ajustesDeDivision.id))
      .where(eq(ajustesDeDivision.divisionId, divisionId));
    const [fila] = await bd
      .select({ id: costosDelCiclo.id })
      .from(costosDelCiclo)
      .where(
        and(
          eq(costosDelCiclo.cicloId, cicloId),
          sql`not (${costosDelCiclo.origen} = 'traslado_entre_ciclos' and (${costosDelCiclo.origenId} in (${deLaDivision}) or ${costosDelCiclo.origenId} in (${deLosAjustes})))`,
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  /** Si el ciclo tiene labores, aplicaciones o asignaciones (aunque estén anuladas). */
  private async registrosDelCiclo(cicloId: string): Promise<boolean> {
    const bd = transaccionEnCurso();
    const [labor] = await bd.select({ id: labores.id }).from(labores).where(eq(labores.cicloId, cicloId)).limit(1);
    const [aplicacion] = await bd
      .select({ id: aplicaciones.id })
      .from(aplicaciones)
      .where(eq(aplicaciones.cicloId, cicloId))
      .limit(1);
    const [asignacion] = await bd
      .select({ id: asignaciones.id })
      .from(asignaciones)
      .where(eq(asignaciones.cicloId, cicloId))
      .limit(1);
    return Boolean(labor ?? aplicacion ?? asignacion);
  }
}
