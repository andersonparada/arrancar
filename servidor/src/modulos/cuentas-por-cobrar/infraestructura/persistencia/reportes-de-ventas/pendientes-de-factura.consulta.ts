import { sql } from 'drizzle-orm';
import type { VentaSinFacturaLeida } from '../../../dominio/reportes-de-ventas/pendientes-de-factura/tipos.js';
import { centavos, filasDe } from './comunes.sql.js';
import { NUMERO_DE_VENTA } from './ventas.consulta.js';

const LINEAS = sql`(select coalesce(json_agg(json_build_object('id', l.id, 'tipo', l.tipo,
    'claseFiscal', l.clase_fiscal, 'total', l.total::text)), '[]')
  from cuentas_por_cobrar.lineas_de_venta l where l.venta_id = v.id)`;

const DEVOLUCIONES = sql`(select coalesce(json_agg(json_build_object('id', d.id, 'fecha', d.fecha::text,
    'anulada', d.fecha_de_anulacion::text, 'total', d.total::text, 'porRegularizar', d.por_regularizar,
    'filas', (select coalesce(json_agg(json_build_object('lineaId', ld.linea_de_venta_id, 'monto', ld.monto::text,
        'iva', ld.iva_rebajado::text)), '[]')
      from cuentas_por_cobrar.lineas_de_devolucion ld where ld.devolucion_id = d.id))), '[]')
  from cuentas_por_cobrar.devoluciones_de_venta d where d.venta_id = v.id)`;

const FACTURAS = sql`(select coalesce(json_agg(json_build_object('documentoId', doc.id,
    'factura', concat_ws('-', nullif(doc.serie, ''), doc.numero), 'fecha', doc.fecha_emision::text,
    'periodo', doc.periodo::text, 'anulada', r.fecha_de_anulacion::text) order by doc.fecha_emision), '[]')
  from cuentas_por_cobrar.regularizacion_ventas rv
  join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
  join libro_de_ventas.documentos doc on doc.id = r.documento_de_libro_id
 where rv.venta_id = v.id)`;

/** El mes del impuesto es el de su documento del Libro. */
const CERTIFICADA = sql`(select json_build_object('documentoId', f.documento_de_libro_id,
    'factura', concat_ws('-', nullif(f.serie, ''), f.numero), 'fecha', f.fecha_de_emision::text,
    'periodo', coalesce(doc.periodo, date_trunc('month', v.fecha_de_entrega)::date)::text, 'anulada', null)
  from cuentas_por_cobrar.certificaciones_fel f
  left join libro_de_ventas.documentos doc on doc.id = f.documento_de_libro_id
 where f.id = v.certificacion_id)`;

interface Fila extends Record<string, unknown> {
  total: string;
  lineas: { id: string; tipo: string; claseFiscal: string; total: string }[];
  devoluciones: (Record<string, unknown> & {
    total: string;
    filas: { lineaId: string; monto: string; iva: string | null }[];
  })[];
}

const aDevolucion = ({ total, filas, ...devolucion }: Fila['devoluciones'][number]) => ({
  ...devolucion,
  totalCentavos: centavos(total),
  filas: filas.map(({ lineaId, monto, iva }) => ({
    lineaId,
    montoCentavos: centavos(monto),
    ivaCentavos: iva === null ? null : centavos(iva),
  })),
});

const aVenta = ({ total, lineas, devoluciones, ...venta }: Fila): VentaSinFacturaLeida =>
  ({
    ...venta,
    totalCentavos: centavos(total),
    lineas: lineas.map(({ total: de, ...linea }) => ({ ...linea, totalCentavos: centavos(de) })),
    devoluciones: devoluciones.map(aDevolucion),
  }) as unknown as VentaSinFacturaLeida;

/**
 * Lo entregado hasta esa fecha sin factura propia: las ventas de control y las formales sin certificar o ajustadas a
 * fin de mes. Trae también las ya ligadas, que a una fecha anterior seguían pendientes.
 */
export async function ventasSinFacturaHasta(hasta: string): Promise<VentaSinFacturaLeida[]> {
  const filas = await filasDe<Fila>(sql`
    select v.id, v.fecha_de_entrega::text as entregada, ${NUMERO_DE_VENTA} as numero, c.nombre as caja,
           v.nombre_del_cliente as cliente, v.total::text as total, v.clase, v.motivo_de_control as "motivoDeControl",
           v.regimen_iva as "regimenIva", v.fecha_de_anulacion::text as anulada, a.fecha::text as ajustada,
           ${CERTIFICADA} as certificada, ${LINEAS} as lineas, ${DEVOLUCIONES} as devoluciones,
           ${FACTURAS} as facturas
      from cuentas_por_cobrar.ventas v
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
      left join cuentas_por_cobrar.ajustes_sin_factura a on a.venta_id = v.id
     where v.inscrita_al_vender and v.fecha_de_entrega <= ${hasta}::date
       and (v.regimen_iva = 'general' or v.regimen_iva like 'pequeno_contribuyente%')
       and (v.clase = 'control' or v.certificacion_id is null or a.venta_id is not null)
     order by v.fecha_de_entrega, v.anio_de_numero, v.numero`);
  return filas.map(aVenta);
}
