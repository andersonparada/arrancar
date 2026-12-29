import { sql, type SQL } from 'drizzle-orm';
import type { FiltroDeLineas, FiltroDeVentas } from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import type { LineaLeida, PrecioEscritoLeido } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { centavos, filasDe, nombreDeUsuario } from './comunes.sql.js';
import { FILTROS_DE_VENTA, NUMERO_DE_VENTA } from './ventas.consulta.js';

/** Las salidas que cuentan de la línea `alias` en el documento con el que salió. */
const salidasDeLaLinea = (
  alias: string,
) => `inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
      where d.id = ${alias}.documento_de_inventario_id and m.tipo = 'salida'
        and ((m.vigente and d.estado = 'vigente') or (v.estado = 'anulada' and d.estado <> 'vigente'))`;

/**
 * El costo vigente del kardex (CV-14) que le toca a la línea `alias`. La que se hace al momento suma los movimientos de
 * sus ingredientes, que la recuerdan. Las demás, el de su artículo en ese documento, repartido por cantidad entre sus
 * líneas. Si la anulación quitó la salida, el que tenía. Los documentos llevan la seguridad de bodegas: de una que quien
 * pide no ve, queda nulo.
 */
const costoDelKardex = (alias: string) =>
  sql.raw(`(case when ${alias}.estado_de_descarga not in ('hecha', 'revertida') then null
    when ${alias}.descarga = 'receta' then
    (select round(-sum(m.costo_total), 2) from ${salidasDeLaLinea(alias)} and m.linea_de_origen_id = ${alias}.id)
    else (select round(-sum(m.costo_total) * ${alias}.cantidad / nullif((select sum(x.cantidad)
          from cuentas_por_cobrar.lineas_de_venta x
         where x.documento_de_inventario_id = ${alias}.documento_de_inventario_id
           and x.articulo_id = ${alias}.articulo_id and x.descarga <> 'receta'
           and x.estado_de_descarga in ('hecha', 'revertida')), 0), 2)
       from ${salidasDeLaLinea(alias)} and m.articulo_id = ${alias}.articulo_id
        and not exists (select 1 from cuentas_por_cobrar.lineas_de_venta r
          where r.id = m.linea_de_origen_id and r.descarga = 'receta')) end)`);

/**
 * El de la línea o, en un combo, el de sus componentes; nulo si a alguno le falta. Un servicio dentro del combo no sale
 * del kardex: no tiene costo que esperar.
 */
const COSTO = sql`case when l.tipo = 'combo' then
  (select case when count(*) = count(c.costo) then sum(c.costo) end from (
     select ${costoDelKardex('h')} as costo from cuentas_por_cobrar.lineas_de_venta h
      where h.linea_de_combo_id = l.id and h.tipo <> 'servicio') c)
  else ${costoDelKardex('l')} end`;

/**
 * Lo que es ingreso: el total sin el IVA si la línea es gravada y la venta lo lleva (como el Libro de ventas y
 * Cultivos). Con factura lo dice su tipo (FACT y FCAM), no el régimen; sin factura, el régimen general.
 */
export const sinIva = (
  tasaDeIva: string,
  total: SQL = sql`l.total`,
) => sql`case when l.clase_fiscal = 'gravada' and coalesce(
    (select f.tipo_dte in ('FACT', 'FCAM') from cuentas_por_cobrar.certificaciones_fel f where f.id = v.certificacion_id),
    v.regimen_iva = 'general')
  then round(${total} / (1 + ${tasaDeIva}::numeric / 100), 2) else ${total} end`;

/** Lo devuelto de la línea en devoluciones vigentes. */
const DEVUELTO = sql`select coalesce(sum(x.cantidad), 0) as cantidad, coalesce(sum(x.monto), 0) as monto
  from cuentas_por_cobrar.lineas_de_devolucion x
  join cuentas_por_cobrar.devoluciones_de_venta d on d.id = x.devolucion_id
 where x.linea_de_venta_id = l.id and d.estado = 'vigente'`;

/**
 * Solo de la línea cuyo precio se escribió al vender, por lo que queda de ella: la referencia es el precio normal (o el
 * menor sin autorización) que tenía ese día. Devuelta toda, ya no sale.
 */
const PRECIO_ESCRITO = sql`case when l.precio_de_referencia is not null then (select json_build_object(
  'cliente', v.nombre_del_cliente,
  'cantidad', (l.cantidad - r.cantidad)::text,
  'pactado', l.precio_pactado,
  'precioNormal', l.precio_de_referencia::text,
  'precio', l.precio_unitario::text,
  'diferencia', (l.total - r.monto - round((l.cantidad - r.cantidad) * l.precio_de_referencia, 2))::text,
  'autorizadaPor', ${nombreDeUsuario('l.rebaja_autorizada_por')}) from (${DEVUELTO}) r where r.cantidad < l.cantidad) end`;

const columnas = ({ signo, tasaDeIva }: { signo: SQL; tasaDeIva: string }) => sql`v.id as "ventaId",
  v.fecha::text as fecha, v.fecha_de_anulacion::text as "fechaDeAnulacion", ${NUMERO_DE_VENTA} as numero, v.clase, c.nombre as caja, l.descripcion as producto, l.tipo,
  l.estado_de_descarga as "estadoDeDescarga", (${signo} * l.cantidad)::text as cantidad,
  (${signo} * l.total)::text as total, (${signo} * ${sinIva(tasaDeIva)})::text as "ingresoSinIva",
  l.articulo_id as "articuloId", v.regimen_iva as "regimenIva",
  l.descuento::text as descuento, ${nombreDeUsuario('l.descuento_dado_por')} as "descuentoDadoPor",
  (${signo} * ${COSTO})::text as costo, ${PRECIO_ESCRITO} as "precioEscrito", ${nombreDeUsuario('v.vendida_por')} as vendedor`;

function aPrecioEscrito(leido: unknown): PrecioEscritoLeido | null {
  if (!leido) return null;
  const { cliente, cantidad, precioNormal, precio, diferencia, autorizadaPor } = leido as Record<string, string>;
  return {
    cliente: cliente!,
    cantidad: cantidad!,
    pactado: (leido as { pactado: boolean }).pactado,
    precioNormalCentavos: centavos(precioNormal),
    precioCentavos: centavos(precio),
    diferenciaCentavos: centavos(diferencia),
    autorizadaPor: autorizadaPor ?? null,
  };
}

export const aLineaLeida = ({
  total,
  ingresoSinIva,
  descuento,
  costo,
  precioEscrito,
  ...fila
}: Record<string, unknown>): LineaLeida => ({
  ...(fila as unknown as LineaLeida),
  totalCentavos: centavos(total),
  ingresoSinIvaCentavos: centavos(ingresoSinIva),
  descuentoCentavos: centavos(descuento),
  costoCentavos: costo === null ? null : centavos(costo),
  precioEscrito: aPrecioEscrito(precioEscrito),
});

interface Seleccion {
  condicion: SQL;
  tasaDeIva: string;
  signo?: SQL;
  desde?: SQL;
}

async function lineasDonde({ condicion, tasaDeIva, signo = sql`1`, desde = sql`` }: Seleccion): Promise<LineaLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${columnas({ signo, tasaDeIva })}
      from cuentas_por_cobrar.lineas_de_venta l
      join cuentas_por_cobrar.ventas v on v.id = l.venta_id
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id ${desde}
     where ${condicion}
     order by v.fecha, v.anio_de_numero, v.numero, l.orden`);
  return filas.map(aLineaLeida);
}

const enElPeriodo = (columna: string, { desde, hasta }: FiltroDeVentas) =>
  sql`${sql.raw(columna)} between ${desde}::date and ${hasta}::date`;

/** Cuenta con +1 lo entregado en el período y con -1 lo que, entregado, se anuló en él. */
const SIGNOS = (filtro: FiltroDeVentas) => sql`cross join lateral (
  select 1 as signo where ${enElPeriodo('v.fecha_de_entrega', filtro)}
  union all select -1 where v.fecha_de_entrega is not null and ${enElPeriodo('v.fecha_de_anulacion', filtro)}) s`;

export const lineasEntregadas = (filtro: FiltroDeLineas) =>
  lineasDonde({
    tasaDeIva: filtro.tasaDeIva,
    desde: SIGNOS(filtro),
    signo: sql`s.signo`,
    condicion: sql`l.linea_de_combo_id is null ${FILTROS_DE_VENTA(filtro)}`,
  });

/** Lo que salió dentro de combos: su precio es el del combo, pero cada cosa tiene su cantidad y su costo. */
export const componentesEntregados = (filtro: FiltroDeLineas) =>
  lineasDonde({
    tasaDeIva: filtro.tasaDeIva,
    desde: SIGNOS(filtro),
    signo: sql`s.signo`,
    condicion: sql`l.linea_de_combo_id is not null ${FILTROS_DE_VENTA(filtro)}`,
  });

export const lineasVendidas = (filtro: FiltroDeLineas) =>
  lineasDonde({
    tasaDeIva: filtro.tasaDeIva,
    condicion: sql`v.estado = 'vigente' and l.linea_de_combo_id is null and ${enElPeriodo('v.fecha', filtro)}
      ${FILTROS_DE_VENTA(filtro)}`,
  });

/**
 * Un bien (también el que va dentro de un combo; no el combo ni un servicio) que se entregó y no ha salido de
 * Inventarios; lo que no se ha entregado va en «Pedidos sin entregar». De lo anulado, lo que tenía existencia por descargar y nunca salió (como «Anuladas sin descargar» de la bandeja).
 */
export const lineasSinDescarga = (filtro: FiltroDeLineas) =>
  lineasDonde({
    tasaDeIva: filtro.tasaDeIva,
    condicion: sql`(v.fecha_de_entrega is not null and ((v.estado = 'vigente'
        and l.tipo in ('articulo', 'platillo', 'bien_sin_existencia') and l.estado_de_descarga in ('pendiente', 'no_aplica'))
      or (v.estado = 'anulada' and l.descarga <> 'ninguna' and l.estado_de_descarga = 'no_aplica')))
      and ${enElPeriodo('v.fecha', filtro)} ${FILTROS_DE_VENTA(filtro)}`,
  });
