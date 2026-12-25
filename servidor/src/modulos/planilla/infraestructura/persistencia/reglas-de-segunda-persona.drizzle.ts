import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ColumnasDeLaOrden, ReglasDeSegundaPersona } from '../../aplicacion/puertos/puertos-de-embargos.js';
import { COLUMNAS_DE_LA_ORDEN } from '../../dominio/embargos/columnas-de-la-orden.js';
import type { TipoDeAutorizacion } from '../../dominio/embargos/datos-de-autorizacion.js';

/** Las columnas de un cambio autorizado que viven en `ordenes_de_embargo` y no en el descuento. */
const DE_LA_ORDEN = new Set<string>(Object.values(COLUMNAS_DE_LA_ORDEN));

const comoJson = (columnas: ColumnasDeLaOrden) => sql`${JSON.stringify(columnas)}::jsonb`;

/** Las preguntas a las funciones de la base que también usan sus disparadores. */
export class ReglasDeSegundaPersonaDrizzle implements ReglasDeSegundaPersona {
  async bloquear(...descuentoIds: string[]): Promise<void> {
    const ordenes = sql.join(
      descuentoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    await transaccionEnCurso().execute(sql`select planilla.bloquear_retenciones(array[${ordenes}], array[]::uuid[])`);
  }

  async bloquearPersona(trabajadorId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select planilla.bloquear_persona(${trabajadorId}::uuid)`);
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

  async siguenIguales(descuentoId: string, anterior: ColumnasDeLaOrden): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ iguales: boolean }>(sql`
      select coalesce(bool_and(planilla.mismo_valor((coalesce(to_jsonb(o), '{}') || to_jsonb(d)) -> a.key, a.value)), true) as iguales
        from planilla.descuentos_programados d
        left join planilla.ordenes_de_embargo o on o.descuento_id = d.id,
             jsonb_each(${comoJson(anterior)}) a
       where d.id = ${descuentoId}::uuid`);
    return rows[0]?.iguales === true;
  }

  async aplicar(descuentoId: string, nuevo: ColumnasDeLaOrden): Promise<void> {
    const columnas = Object.keys(nuevo);
    const delDescuento = columnas.filter((columna) => !DE_LA_ORDEN.has(columna));
    const deLaOrden = columnas.filter((columna) => DE_LA_ORDEN.has(columna));
    const destino = { nuevo, descuentoId };
    if (delDescuento.length > 0) await escribir('descuentos_programados', delDescuento, { ...destino, llave: 'id' });
    if (deLaOrden.length > 0) await escribir('ordenes_de_embargo', deLaOrden, { ...destino, llave: 'descuento_id' });
  }
}

async function escribir(
  tabla: string,
  columnas: readonly string[],
  { nuevo, descuentoId, llave }: { nuevo: ColumnasDeLaOrden; descuentoId: string; llave: string },
): Promise<void> {
  const asignaciones = sql.join(
    columnas.map((columna) => sql`${sql.identifier(columna)} = n.${sql.identifier(columna)}`),
    sql`, `,
  );
  const destino = sql`planilla.${sql.identifier(tabla)}`;
  await transaccionEnCurso().execute(sql`
    update ${destino} d set ${asignaciones}, actualizado_en = now()
      from jsonb_populate_record(null::${destino}, ${comoJson(nuevo)}) n
     where d.${sql.identifier(llave)} = ${descuentoId}::uuid`);
}
