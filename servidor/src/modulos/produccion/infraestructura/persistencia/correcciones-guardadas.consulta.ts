import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CorreccionGuardada } from '../../aplicacion/puertos/repositorio-de-correcciones.js';

type Fila = Omit<CorreccionGuardada, 'creadoEn' | 'resueltaEn'> & {
  creadoEn: Date | string;
  resueltaEn: Date | string | null;
};

const nombreDe = (columna: string) =>
  sql`(select trim(u.nombres || ' ' || u.apellidos) from core.usuarios u where u.id = ${sql.raw(columna)})`;

const RENGLONES = sql`(select coalesce(json_agg(json_build_object(
      'productoDeOrdenId', pc.producto_de_orden_id, 'articuloId', p.articulo_id, 'nombre', a.nombre,
      'unidadNombre', un.nombre, 'cantidadOriginal', p.cantidad_buena::text,
      'cantidadAnterior', pc.cantidad_anterior::text,
      'cantidadCorrecta', pc.cantidad_correcta::text, 'diferenciaEnBase', pc.diferencia_en_base::text,
      'costoAnterior', pc.costo_anterior::text, 'costoNuevo', pc.costo_nuevo::text) order by p.orden), '[]')
    from produccion.productos_de_correccion pc
    join produccion.productos_de_orden p on p.id = pc.producto_de_orden_id
    join inventarios.articulos a on a.id = p.articulo_id
    join inventarios.unidades un on un.id = p.unidad_id
   where pc.correccion_id = c.id)`;

const enIso = (fecha: Date | string | null) => (fecha === null ? null : new Date(fecha).toISOString());

/** Las correcciones que ve quien pregunta, las pendientes primero. `condicion` habla de `c`. */
export async function correccionesDonde(condicion: SQL): Promise<CorreccionGuardada[]> {
  const { rows } = await transaccionEnCurso().execute<Fila & Record<string, unknown>>(sql`
    select c.id, c.orden_id as "ordenId", o.numero as "ordenNumero", c.numero, c.estado, c.motivo, c.comprobacion,
           c.boleta_archivo_id as "boletaArchivoId", c.creado_por as "creadoPor", c.creado_en as "creadoEn",
           c.lote_anotado_por as "loteAnotadoPor", r.nombre as "recetaNombre",
           ${nombreDe('c.creado_por')} as "pedidaPorNombre", ${nombreDe('c.lote_anotado_por')} as "loteAnotadoPorNombre",
           ${nombreDe('c.resuelta_por')} as "resueltaPorNombre", c.resuelta_en as "resueltaEn", c.fecha_de_aplicacion::text as "fechaDeAplicacion",
           o.fecha::text as "fechaDelLote",
           (select count(*)::int from produccion.correcciones_de_peso x
             where x.orden_id = c.orden_id and x.id <> c.id and x.documento_de_inventario_id is not null
               and (c.resuelta_en is null or x.resuelta_en < c.resuelta_en)) as "correccionesAnteriores",
           c.documento_de_inventario_id as "documentoDeInventarioId", c.resuelta_por as "resueltaPor",
           c.motivo_de_resolucion as "motivoDeResolucion", c.aprobada_por_el_dueno as "aprobadaPorElDueno",
           c.autoaprobada, c.huella_de_captura as "huellaDeCaptura", c.avisos, ${RENGLONES} as renglones
      from produccion.correcciones_de_peso c
      join produccion.ordenes o on o.id = c.orden_id
      join produccion.versiones v on v.id = o.version_id
      join produccion.recetas r on r.id = v.receta_id
     where ${condicion}
     order by (c.estado = 'pedida') desc, c.creado_en desc, c.id`);
  return rows.map((fila) => ({ ...fila, creadoEn: enIso(fila.creadoEn)!, resueltaEn: enIso(fila.resueltaEn) }));
}
