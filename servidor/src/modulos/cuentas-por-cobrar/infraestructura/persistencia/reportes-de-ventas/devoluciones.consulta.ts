import { sql, type SQL } from 'drizzle-orm';
import type { FiltroDeLineas, FiltroDeVentas } from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import type { DevolucionLeida, LineaLeida } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { centavos, filasDe, nombreDeUsuario, numeroDe } from './comunes.sql.js';
import { aLineaLeida, sinIva } from './lineas.consulta.js';
import { aVentaLeida, columnasDeVenta, FILTROS_DE_VENTA, NUMERO_DE_VENTA } from './ventas.consulta.js';

const enElPeriodo = (columna: string, { desde, hasta }: FiltroDeVentas) =>
  sql`${sql.raw(columna)} between ${desde}::date and ${hasta}::date`;

/** Las devoluciones hechas en el período y las anuladas dentro de él, con su venta. */
export async function devolucionesDelPeriodo(filtro: FiltroDeVentas): Promise<DevolucionLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${columnasDeVenta}, d.fecha::text as "fechaDeLaDevolucion",
      d.fecha_de_anulacion::text as "anulacionDeLaDevolucion", ${numeroDe('d')} as "numeroDeDevolucion",
      d.total::text as devuelto_en_ella, d.a_la_deuda::text as deuda, d.entregado::text as entregado,
      d.a_favor::text as favor, d.motivo as "motivoDeLaDevolucion"
      from cuentas_por_cobrar.devoluciones_de_venta d
      join cuentas_por_cobrar.ventas v on v.id = d.venta_id
      join cuentas_por_cobrar.formas_de_venta f on f.id = v.forma_id
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
     where (${enElPeriodo('d.fecha', filtro)} or ${enElPeriodo('d.fecha_de_anulacion', filtro)})
       ${FILTROS_DE_VENTA(filtro)}
     order by d.fecha, d.anio_de_numero, d.numero`);
  return filas.map(aDevolucion);
}

function aDevolucion(fila: Record<string, unknown>): DevolucionLeida {
  const {
    fechaDeLaDevolucion,
    anulacionDeLaDevolucion,
    numeroDeDevolucion,
    devuelto_en_ella,
    deuda,
    entregado,
    favor,
    motivoDeLaDevolucion,
    ...venta
  } = fila;
  return {
    fecha: fechaDeLaDevolucion as string,
    fechaDeAnulacion: anulacionDeLaDevolucion as string | null,
    numero: numeroDeDevolucion as string,
    motivo: motivoDeLaDevolucion as string,
    totalCentavos: centavos(devuelto_en_ella),
    aLaDeudaCentavos: centavos(deuda),
    entregadoCentavos: centavos(entregado),
    aFavorCentavos: centavos(favor),
    venta: aVentaLeida(venta),
  };
}

/** Lo de la línea de arriba (un combo junta sus componentes, que no llevan dinero pero sí costo). */
const PROPIA = sql`filter (where h.id = l.id)`;

/** El costo que la devolución regresó a la bodega; lo hecho al momento, el de sus ingredientes. */
const COSTO_DEVUELTO = sql`(s.signo * sum(coalesce(x.costo_al_registrar, i.costo,
  case when x.destino_de_receta is not null then 0 end)))::text`;

/** Lo devuelto que el cliente ya había consumido, en positivo al devolver. */
const CONSUMIDA = sql`(-s.signo * coalesce(sum(x.cantidad)
  filter (where h.id = l.id and x.destino_de_receta = 'consumido'), 0))::text`;

/** En qué línea se junta lo devuelto y cuáles se leen. */
interface Devueltas {
  suLinea: SQL;
  cuales: SQL;
}

const conLoConsumido = (fila: Record<string, unknown>): LineaLeida => ({
  ...aLineaLeida(fila),
  consumida: fila.consumida as string,
});

async function devueltas(filtro: FiltroDeLineas, { suLinea, cuales }: Devueltas): Promise<LineaLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select v.id as "ventaId", v.fecha::text as fecha, null::text as "fechaDeAnulacion", ${NUMERO_DE_VENTA} as numero,
      v.clase, c.nombre as caja, l.descripcion as producto, l.tipo, l.estado_de_descarga as "estadoDeDescarga",
      l.articulo_id as "articuloId", v.regimen_iva as "regimenIva", (s.signo * coalesce(sum(x.cantidad) ${PROPIA}, 0))::text as cantidad,
      ${CONSUMIDA} as consumida,
      (s.signo * sum(x.monto))::text as total,
      (s.signo * ${sinIva(filtro.tasaDeIva, sql`sum(x.monto)`)})::text as "ingresoSinIva",
      '0' as descuento, null::text as "descuentoDadoPor", ${COSTO_DEVUELTO} as costo,
      ${nombreDeUsuario('v.vendida_por')} as vendedor
    from cuentas_por_cobrar.devoluciones_de_venta d
    cross join lateral (select -1 as signo where ${enElPeriodo('d.fecha', filtro)}
      union all select 1 where ${enElPeriodo('d.fecha_de_anulacion', filtro)}) s
    join cuentas_por_cobrar.lineas_de_devolucion x on x.devolucion_id = d.id
    left join lateral (select sum(y.costo_al_registrar) as costo from cuentas_por_cobrar.insumos_devueltos y
       where y.linea_de_devolucion_id = x.id) i on true
    join cuentas_por_cobrar.lineas_de_venta h on h.id = x.linea_de_venta_id
    join cuentas_por_cobrar.lineas_de_venta l on l.id = ${suLinea}
    join cuentas_por_cobrar.ventas v on v.id = d.venta_id
    join cuentas_por_cobrar.cajas c on c.id = v.caja_id
    where ${cuales} ${FILTROS_DE_VENTA(filtro)}
    group by d.id, s.signo, l.id, v.id, c.nombre
    order by v.fecha, l.orden`);
  return filas.map(conLoConsumido);
}

/**
 * Lo devuelto como líneas de venta en negativo, en la fecha de la devolución; la anulación de una devolución lo vuelve a
 * sumar en la suya. El costo es el que la devolución regresó a la bodega.
 */
export const lineasDevueltas = (filtro: FiltroDeLineas) =>
  devueltas(filtro, { suLinea: sql`coalesce(h.linea_de_combo_id, h.id)`, cuales: sql`true` });

/** Lo devuelto de lo que iba dentro de combos, cada cosa con su cantidad y su costo. */
export const componentesDevueltos = (filtro: FiltroDeLineas) =>
  devueltas(filtro, { suLinea: sql`h.id`, cuales: sql`h.linea_de_combo_id is not null` });
