import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CorreccionDePesoDelReporte } from '../../../core/contratos/produccion-correcciones.contratos.js';

type Fila = CorreccionDePesoDelReporte & Record<string, unknown>;

interface Periodo {
  desde: string;
  hasta: string;
}

const nombreDe = (columna: string) =>
  sql`coalesce((select trim(u.nombres || ' ' || u.apellidos) from core.usuarios u where u.id = ${sql.raw(columna)}), '')`;

const deLasCorrecciones = ({ desde, hasta }: Periodo) => sql`
  select 'correccion' as tipo, c.numero, o.numero as lote, c.fecha_de_aplicacion::text as fecha, a.nombre as articulo,
         trim_scale(pc.cantidad_anterior)::text || ' → ' || trim_scale(pc.cantidad_correcta)::text as cantidad,
         c.boleta_archivo_id is not null as "tieneBoleta",
         'Pidió ' || ${nombreDe('c.creado_por')} || '; aprobó ' || ${nombreDe('c.resuelta_por')}
           || case when c.aprobada_por_el_dueno then ' (dueño, sin otra persona)'
                   when c.autoaprobada then ' (autoaprobada)' else '' end
           || case when c.resuelta_por = c.lote_anotado_por then '. La aprobó quien anotó el lote' else '' end
           || case when c.estado = 'anulada' then '. Anulada el ' || to_char(c.fecha_de_anulacion, 'DD/MM/YYYY')
                || ' por ' || ${nombreDe('c.anulado_por')} || ': ' || c.motivo_de_anulacion else '' end
           as quien,
         case when c.estado = 'aprobada' then round((pc.costo_nuevo - pc.costo_anterior) * 100)::int end
           as "efectoCentavos",
         c.estado = 'anulada' as anulada
    from produccion.correcciones_de_peso c
    join produccion.ordenes o on o.id = c.orden_id
    join produccion.productos_de_correccion pc on pc.correccion_id = c.id
    join produccion.productos_de_orden p on p.id = pc.producto_de_orden_id
    join inventarios.articulos a on a.id = p.articulo_id
   where c.documento_de_inventario_id is not null and c.estado in ('aprobada', 'anulada')
     and c.fecha_de_aplicacion between ${desde} and ${hasta}
     and pc.cantidad_anterior <> pc.cantidad_correcta`;

/** Anular y volver a anotar también cambia un peso: los lotes anulados salen a la vista (O1). */
const deLosAnulados = ({ desde, hasta }: Periodo) => sql`
  select 'lote_anulado', o.numero, o.numero, o.fecha_de_anulacion::text, a.nombre,
         trim_scale(p.cantidad_buena)::text, null,
         'Anuló ' || ${nombreDe('o.anulado_por')} || ': ' || o.motivo_de_anulacion, null, false
    from produccion.ordenes o
    join produccion.productos_de_orden p on p.orden_id = o.id
    join inventarios.articulos a on a.id = p.articulo_id
   where o.estado = 'anulada' and o.fecha_de_anulacion between ${desde} and ${hasta}`;

/** Lo que cada quien ve lo limita además la RLS a sus bodegas. */
export async function correccionesDelReporte(periodo: Periodo): Promise<CorreccionDePesoDelReporte[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(
    sql`${deLasCorrecciones(periodo)} union all ${deLosAnulados(periodo)} order by fecha, lote, articulo`,
  );
  return rows;
}
