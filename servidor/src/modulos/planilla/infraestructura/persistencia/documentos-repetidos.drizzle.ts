import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DocumentoBuscado } from '../../aplicacion/puertos/puertos-de-descuentos.js';

/** El total es de la empresa (`planilla.contar_documentos_repetidos`); los nombres, solo los que la RLS deja ver. */
export async function documentosRepetidos(buscado: DocumentoBuscado) {
  const { clase, subtipo, numero, excluido, trabajadorId } = buscado;
  const transaccion = transaccionEnCurso();
  const conteo = await transaccion.execute<{ total: number }>(
    sql`select planilla.contar_documentos_repetidos(${clase}, ${subtipo}, ${numero}, ${excluido}::uuid) as total`,
  );
  const visibles = await transaccion.execute<{ nombre: string }>(sql`
    select te.nombre_mostrar as nombre from planilla.descuentos_programados d
      join planilla.trabajadores t on t.id = d.trabajador_id join terceros.terceros te on te.id = t.tercero_id
     where d.clase = ${clase} and d.subtipo_de_deuda is not distinct from ${subtipo} and d.estado <> 'anulado'
       and d.id <> ${excluido}::uuid and (${trabajadorId}::uuid is null or d.trabajador_id = ${trabajadorId}::uuid)
       and lower(regexp_replace(d.constancia_numero, '\\s+', '', 'g')) = lower(regexp_replace(${numero}, '\\s+', '', 'g'))`);
  const total = trabajadorId === null ? Number(conteo.rows[0]?.total ?? 0) : visibles.rows.length;
  return { total, visibles: visibles.rows.map(({ nombre }) => nombre) };
}
