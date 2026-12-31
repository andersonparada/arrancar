import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ConsultasDePreparados, SumaDePreparados } from '../../aplicacion/puertos/consultas-de-preparados.js';
import { preparaciones } from './preparaciones.tablas.js';
import { recetas } from './recetas.tablas.js';
import { versiones } from './versiones.tablas.js';

/** Lo que de una salida volvió a la bodega por una devolución. */
const devuelto = sql`select sum(abs(r.cantidad)) as cantidad, sum(r.costo_total) as costo
    from inventarios.movimientos r join inventarios.documentos dr on dr.id = r.documento_id
   where r.movimiento_de_origen_id = ${movimientos.id} and r.vigente
     and dr.estado = 'vigente' and dr.clase = 'devolucion_de_venta'`;

/**
 * Lo que salió de los ingredientes de cada línea preparada desde esa fecha, sin lo que volvió (como el estado de costo).
 * De las unidades se resta la parte de sus ingredientes que volvió.
 */
const salidas = (desde: string | null) => sql`select
    round(${preparaciones.cantidad} * (1 - coalesce(sum(v.cantidad), 0) / nullif(sum(abs(${movimientos.cantidad})), 0)), 4)
      as cantidad,
    -sum(${movimientos.costoTotal} + coalesce(v.costo, 0)) as costo
  from ${preparaciones}
  join ${versiones} on ${versiones.id} = ${preparaciones.versionId}
  join ${movimientos} on ${movimientos.lineaDeOrigenId} = ${preparaciones.lineaDeVentaId}
    and ${movimientos.tipo} = 'salida' and ${movimientos.vigente}
  join ${documentos} on ${documentos.id} = ${movimientos.documentoId} and ${documentos.estado} = 'vigente'
  left join lateral (${devuelto}) v on true
  where ${preparaciones.vigente} ${desde ? sql`and ${movimientos.fecha} >= ${desde}::date` : sql``}`;

export class ConsultasDePreparadosDrizzle implements ConsultasDePreparados {
  async unidadDe(recetaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: unidades.nombre })
      .from(recetas)
      .leftJoin(articulos, eq(articulos.id, recetas.articuloId))
      .leftJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
      .where(eq(recetas.id, recetaId));
    // Una receta de varios productos no se hace al vender: no tiene unidad ni nada preparado.
    return fila ? (fila.nombre ?? '') : null;
  }

  /** Con la seguridad por bodega: solo cuenta lo que salió de las que ve quien pregunta. */
  async sumar(recetaId: string, desde: string | null): Promise<SumaDePreparados> {
    const { rows } = await transaccionEnCurso().execute<{ cantidad: string; costo: string }>(sql`
      select coalesce(sum(l.cantidad), 0)::text as cantidad, coalesce(sum(l.costo), 0)::text as costo
        from (${salidas(desde)} and ${versiones.recetaId} = ${recetaId} group by ${preparaciones.id}) l`);
    return rows[0]!;
  }
}
