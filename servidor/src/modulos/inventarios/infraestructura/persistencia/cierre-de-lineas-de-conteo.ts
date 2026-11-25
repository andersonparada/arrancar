import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CierreDeConteo } from '../../aplicacion/puertos/repositorio-de-conteos.js';
import { deDiezmilesimas } from '../../dominio/decimales.js';
import { enTandas } from './en-tandas.js';
import { SIN_LOTE } from './existencias.tablas.js';

/** Al cerrar: la existencia de cada línea y lo no contado como cero, una tanda de filas por sentencia. */
export async function cerrarLineas(conteoId: string, { lineas, ahora, usuarioId }: CierreDeConteo): Promise<void> {
  for (const tanda of enTandas(lineas)) {
    const valores = sql.join(
      tanda.map(
        (l) =>
          sql`(${l.articuloId}::uuid, ${l.loteId ?? SIN_LOTE}::uuid, ${deDiezmilesimas(l.existenciaAlCerrar)}::numeric)`,
      ),
      sql`, `,
    );
    await transaccionEnCurso().execute(sql`
      update inventarios.lineas_de_conteo l
         set existencia_al_cerrar = v.al_cerrar,
             contado = coalesce(l.contado, 0),
             contado_en = coalesce(l.contado_en, ${ahora.toISOString()}::timestamptz),
             contado_por = coalesce(l.contado_por, ${usuarioId}::uuid),
             actualizado_en = now()
        from (values ${valores}) as v(articulo_id, lote_clave, al_cerrar)
       where l.conteo_id = ${conteoId}::uuid and l.articulo_id = v.articulo_id and l.lote_clave = v.lote_clave`);
  }
}
