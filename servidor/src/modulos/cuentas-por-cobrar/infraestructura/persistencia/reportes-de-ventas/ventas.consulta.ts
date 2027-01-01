import { sql, type SQL } from 'drizzle-orm';
import type { FiltroDeVentas } from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import type { PedidoLeido, VentaAnuladaLeida, VentaLeida } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { centavos, filasDe, nombreDeUsuario, numeroDe, siFiltra } from './comunes.sql.js';

export const FILTROS_DE_VENTA = ({ cajaId, formaId, vendedorId }: FiltroDeVentas) =>
  sql`${siFiltra('v.caja_id', cajaId)} ${siFiltra('v.forma_id', formaId)} ${siFiltra('v.vendida_por', vendedorId)}`;

/** El que se ve: el de control, el de la factura o el correlativo. */
export const NUMERO_DE_VENTA = sql`coalesce(v.numero_impreso, v.foto_fiscal->>'numeroDeFactura', ${numeroDe('v')})`;

export const columnasDeVenta = sql`v.id, v.fecha::text as fecha, v.fecha_de_entrega::text as "fechaDeEntrega",
  v.fecha_de_anulacion::text as "fechaDeAnulacion", ${NUMERO_DE_VENTA} as numero, v.clase, f.nombre as forma,
  c.nombre as caja, ${nombreDeUsuario('v.vendida_por')} as vendedor, v.nombre_del_cliente as cliente,
  v.total::text as total, v.motivo_de_control as "motivoDeControl",
  exists (select 1 from cuentas_por_cobrar.regularizacion_ventas rv where rv.venta_id = v.id and rv.vigente) as regularizada,
  (select concat_ws('-', nullif(d.serie, ''), d.numero) from cuentas_por_cobrar.regularizacion_ventas rv
    join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
    join libro_de_ventas.documentos d on d.id = r.documento_de_libro_id
    where rv.venta_id = v.id and rv.vigente limit 1) as factura,
  coalesce((select sum(dv.total) from cuentas_por_cobrar.devoluciones_de_venta dv
    where dv.venta_id = v.id and dv.estado = 'vigente'), 0)::text as devuelto`;

export const aVentaLeida = ({ total, devuelto, ...fila }: Record<string, unknown>): VentaLeida => ({
  ...(fila as unknown as VentaLeida),
  totalCentavos: centavos(total),
  devueltoCentavos: centavos(devuelto),
});

async function ventasDonde(condicion: SQL): Promise<VentaLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${columnasDeVenta}
      from cuentas_por_cobrar.ventas v
      join cuentas_por_cobrar.formas_de_venta f on f.id = v.forma_id
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
     where ${condicion}
     order by v.fecha, v.anio_de_numero, v.numero`);
  return filas.map(aVentaLeida);
}

export const ventasDelPeriodo = (filtro: FiltroDeVentas) =>
  ventasDonde(sql`(v.fecha_de_entrega between ${filtro.desde}::date and ${filtro.hasta}::date
    or v.fecha_de_anulacion between ${filtro.desde}::date and ${filtro.hasta}::date) ${FILTROS_DE_VENTA(filtro)}`);

export const ventasDeControl = (filtro: FiltroDeVentas) =>
  ventasDonde(sql`v.clase = 'control' and v.fecha between ${filtro.desde}::date and ${filtro.hasta}::date
    ${FILTROS_DE_VENTA(filtro)}`);

export async function ventasAnuladas(filtro: FiltroDeVentas): Promise<VentaAnuladaLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select v.fecha_de_anulacion::text as "fechaDeAnulacion", v.fecha::text as fecha, ${NUMERO_DE_VENTA} as numero,
           v.clase, c.nombre as caja, v.nombre_del_cliente as cliente, v.total::text as total,
           v.motivo_de_anulacion as motivo, ${nombreDeUsuario('v.anulado_por')} as "anuladaPor",
           ${nombreDeUsuario('a.autorizadora')} as "autorizadaPor", a.autorizadora = v.anulado_por as autoaprobada,
           v.destino_de_la_mercaderia as "destinoDeLaMercaderia"
      from cuentas_por_cobrar.ventas v
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
      left join lateral (select cuentas_por_cobrar.autorizadora_de_operacion(v.autorizacion_de_anulacion_id)
        as autorizadora) a on true
     where v.fecha_de_anulacion between ${filtro.desde}::date and ${filtro.hasta}::date ${FILTROS_DE_VENTA(filtro)}
     order by v.fecha_de_anulacion, v.anio_de_numero, v.numero`);
  return filas.map(({ total, ...fila }) => ({
    ...(fila as unknown as VentaAnuladaLeida),
    totalCentavos: centavos(total),
  }));
}

export async function pedidosPendientes(cajaId?: string): Promise<PedidoLeido[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select v.fecha::text as fecha, ${NUMERO_DE_VENTA} as numero, v.clase, v.nombre_del_cliente as cliente,
           c.nombre as caja,
           ${nombreDeUsuario('v.vendida_por')} as vendedor, v.total::text as total,
           coalesce((select sum(p.monto) from cuentas_por_cobrar.pagos_de_venta p
                      where p.venta_id = v.id and p.vigente), 0)::text as pagado
      from cuentas_por_cobrar.ventas v join cuentas_por_cobrar.cajas c on c.id = v.caja_id
     where v.estado = 'vigente' and v.entrega = 'pendiente' ${siFiltra('v.caja_id', cajaId)}
     order by v.fecha, v.anio_de_numero, v.numero`);
  return filas.map(({ total, pagado, ...fila }) => ({
    ...(fila as unknown as PedidoLeido),
    totalCentavos: centavos(total),
    pagadoCentavos: centavos(pagado),
  }));
}
