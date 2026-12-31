import { inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { LecturasDeLoSinFactura, LoSinFactura } from '../../aplicacion/reportes/puertos-de-lo-sin-factura.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import { articulos } from './articulos.tablas.js';
import { cierresDeEntradasPorFacturar as bajas } from './bajas.tablas.js';
import { bodegas } from './bodegas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { facturasDeEntradas, renglonesDeFacturasDeEntradas as ligados } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { unidades } from './unidades.tablas.js';

type Fila = Record<'entradaId' | 'fecha' | 'proveedorId' | 'proveedorNombre' | 'bodegaNombre', string> &
  Record<'numeroDeVale' | 'movimientoId' | 'articuloId' | 'articuloNombre' | 'unidadNombre', string | null> & {
    numero: number;
    cantidad: string;
    monto: string;
  };

/** Cuánto de cada movimiento salió de «por facturar» hasta `corte`: devuelto, ligado y dado de baja. */
const salidoDe = (corte: string) => sql`
  select movimiento_id, sum(cantidad) as cantidad, sum(monto) as monto from (
    select s.movimiento_de_origen_id as movimiento_id, -s.cantidad as cantidad, s.monto_de_nota as monto
      from ${movimientos} s join ${documentos} o on o.id = s.documento_id
     where o.clase = 'devolucion_por_facturar' and o.estado = 'vigente' and s.vigente and s.fecha <= ${corte}::date
    union all
    select r.movimiento_id, r.cantidad, r.costo_recibido
      from ${ligados} r join ${facturasDeEntradas} f on f.id = r.factura_de_entrada_id
     where r.vigente and f.fecha <= ${corte}::date
    union all
    select c.movimiento_id, c.cantidad, c.monto from ${bajas} c where c.vigente and c.fecha <= ${corte}::date
  ) todo group by movimiento_id`;

/**
 * La misma cuenta que `inventarios.por_facturar_al` (la que cuadra Contabilidad), por movimiento y bajo la seguridad por
 * bodega: se une a los documentos que el usuario ve.
 */
const consulta = (corte: string) => sql`
  select d.id as "entradaId", d.numero, d.fecha::text as fecha, d.proveedor_id as "proveedorId",
         t.nombre_mostrar as "proveedorNombre", d.numero_de_vale as "numeroDeVale", b.nombre as "bodegaNombre",
         m.id as "movimientoId", m.articulo_id as "articuloId", a.nombre as "articuloNombre", u.nombre as "unidadNombre",
         coalesce(m.cantidad - coalesce(x.cantidad, 0), 0)::text as cantidad,
         coalesce(m.costo_total - coalesce(x.monto, 0), 0)::numeric(14,2)::text as monto
    from ${documentos} d
    join ${proveedores} p on p.id = d.proveedor_id
    join ${terceros} t on t.id = p.tercero_id
    join ${bodegas} b on b.id = d.bodega_id
    left join ${movimientos} m on m.documento_id = d.id and m.vigente and m.tipo = 'entrada'
    left join (${salidoDe(corte)}) x on x.movimiento_id = m.id
    left join ${articulos} a on a.id = m.articulo_id
    left join ${unidades} u on u.id = a.unidad_base_id
   where d.clase = 'entrada_por_facturar' and d.estado = 'vigente' and d.fecha <= ${corte}::date
     and (m.id is null or m.cantidad > coalesce(x.cantidad, 0))
   order by t.nombre_mostrar, d.proveedor_id, d.numero, m.secuencia`;

export class LecturasDeLoSinFacturaDrizzle implements LecturasDeLoSinFactura {
  async alCorte(corte: string): Promise<LoSinFactura[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(consulta(corte));
    return rows.map((fila) => ({
      ...fila,
      cantidad: aDiezmilesimas(fila.cantidad),
      monto: aCentavosEnteros(fila.monto),
    }));
  }

  async origenesDe(documentoIds: readonly string[]): Promise<Map<string, string>> {
    if (documentoIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: documentos.id, origen: documentos.documentoDeOrigenId })
      .from(documentos)
      .where(inArray(documentos.id, [...documentoIds]));
    return new Map(filas.flatMap(({ id, origen }) => (origen ? [[id, origen] as const] : [])));
  }
}
