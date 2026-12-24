import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ColumnasDeLaOrden, ReglasDeSegundaPersona } from '../../aplicacion/puertos/puertos-de-embargos.js';
import type { TipoDeAutorizacion } from '../../dominio/embargos/datos-de-autorizacion.js';

const comoJson = (columnas: ColumnasDeLaOrden) => sql`${JSON.stringify(columnas)}::jsonb`;

/** Las preguntas a las funciones de la base que también usan sus disparadores. */
export class ReglasDeSegundaPersonaDrizzle implements ReglasDeSegundaPersona {
  async bloquear(descuentoId: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select planilla.bloquear_retenciones(array[${descuentoId}::uuid], array[]::uuid[])`,
    );
  }

  async tiposPorAutorizar(descuentoId: string, nuevo: ColumnasDeLaOrden): Promise<TipoDeAutorizacion[]> {
    const { rows } = await transaccionEnCurso().execute<{ tipos: TipoDeAutorizacion[] }>(
      sql`select planilla.tipos_por_autorizar(${descuentoId}::uuid, ${comoJson(nuevo)}) as tipos`,
    );
    return rows[0]?.tipos ?? [];
  }

  async necesitaAltaAnterior(descuentoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ necesita: boolean }>(
      sql`select planilla.necesita_alta_anterior(${descuentoId}::uuid) as necesita`,
    );
    return rows[0]?.necesita === true;
  }

  async columnas(descuentoId: string): Promise<ColumnasDeLaOrden> {
    const { rows } = await transaccionEnCurso().execute<{ fila: ColumnasDeLaOrden }>(
      sql`select to_jsonb(d) as fila from planilla.descuentos_programados d where d.id = ${descuentoId}::uuid`,
    );
    return rows[0]?.fila ?? {};
  }

  async siguenIguales(descuentoId: string, anterior: ColumnasDeLaOrden): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ iguales: boolean }>(sql`
      select coalesce(bool_and(planilla.mismo_valor(to_jsonb(d) -> a.key, a.value)), true) as iguales
        from planilla.descuentos_programados d, jsonb_each(${comoJson(anterior)}) a
       where d.id = ${descuentoId}::uuid`);
    return rows[0]?.iguales === true;
  }

  async aplicar(descuentoId: string, nuevo: ColumnasDeLaOrden): Promise<void> {
    const columnas = sql.join(
      Object.keys(nuevo).map((columna) => sql`${sql.identifier(columna)} = n.${sql.identifier(columna)}`),
      sql`, `,
    );
    await transaccionEnCurso().execute(sql`
      update planilla.descuentos_programados d set ${columnas}, actualizado_en = now()
        from jsonb_populate_record(null::planilla.descuentos_programados, ${comoJson(nuevo)}) n
       where d.id = ${descuentoId}::uuid`);
  }
}
