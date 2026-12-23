import { sql, type SQL } from 'drizzle-orm';
import type { FiltroDeVentas } from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import type { LineaLeida } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { centavos, filasDe, nombreDeUsuario } from './comunes.sql.js';
import { FILTROS_DE_VENTA, NUMERO_DE_VENTA } from './ventas.consulta.js';

/** El costo de una línea: el suyo o, en un combo, el de sus componentes; nulo si a alguno le falta. */
const COSTO = sql`coalesce(l.costo_al_registrar, (select case when count(*) = count(h.costo_al_registrar)
  then sum(h.costo_al_registrar) end from cuentas_por_cobrar.lineas_de_venta h where h.linea_de_combo_id = l.id))`;

const columnas = (signo: SQL) => sql`v.id as "ventaId", v.fecha::text as fecha, ${NUMERO_DE_VENTA} as numero,
  v.clase, c.nombre as caja, l.descripcion as producto, l.tipo, l.estado_de_descarga as "estadoDeDescarga",
  (${signo} * l.cantidad)::text as cantidad, (${signo} * l.total)::text as total, l.descuento::text as descuento,
  ${nombreDeUsuario('l.descuento_dado_por')} as "descuentoDadoPor", (${signo} * ${COSTO})::text as costo,
  ${nombreDeUsuario('v.vendida_por')} as vendedor`;

interface Seleccion {
  condicion: SQL;
  signo?: SQL;
  desde?: SQL;
}

async function lineasDonde({ condicion, signo = sql`1`, desde = sql`` }: Seleccion): Promise<LineaLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${columnas(signo)}
      from cuentas_por_cobrar.lineas_de_venta l
      join cuentas_por_cobrar.ventas v on v.id = l.venta_id
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id ${desde}
     where ${condicion}
     order by v.fecha, v.anio_de_numero, v.numero, l.orden`);
  return filas.map(({ total, descuento, costo, ...fila }) => ({
    ...(fila as unknown as LineaLeida),
    totalCentavos: centavos(total),
    descuentoCentavos: centavos(descuento),
    costoCentavos: costo === null ? null : centavos(costo),
  }));
}

const enElPeriodo = (columna: string, { desde, hasta }: FiltroDeVentas) =>
  sql`${sql.raw(columna)} between ${desde}::date and ${hasta}::date`;

/** Cuenta con +1 lo entregado en el período y con -1 lo que, entregado, se anuló en él. */
const SIGNOS = (filtro: FiltroDeVentas) => sql`cross join lateral (
  select 1 as signo where ${enElPeriodo('v.fecha_de_entrega', filtro)}
  union all select -1 where v.fecha_de_entrega is not null and ${enElPeriodo('v.fecha_de_anulacion', filtro)}) s`;

export const lineasEntregadas = (filtro: FiltroDeVentas) =>
  lineasDonde({
    desde: SIGNOS(filtro),
    signo: sql`s.signo`,
    condicion: sql`l.linea_de_combo_id is null ${FILTROS_DE_VENTA(filtro)}`,
  });

export const lineasVendidas = (filtro: FiltroDeVentas) =>
  lineasDonde({
    condicion: sql`v.estado = 'vigente' and l.linea_de_combo_id is null and ${enElPeriodo('v.fecha', filtro)}
      ${FILTROS_DE_VENTA(filtro)}`,
  });

/** Un bien (también el que va dentro de un combo; no el combo ni un servicio) que no ha salido de Inventarios. */
export const lineasSinDescarga = (filtro: FiltroDeVentas) =>
  lineasDonde({
    condicion: sql`v.estado = 'vigente' and l.tipo in ('articulo', 'platillo', 'bien_sin_existencia')
      and l.estado_de_descarga in ('pendiente', 'no_aplica') and ${enElPeriodo('v.fecha', filtro)}
      ${FILTROS_DE_VENTA(filtro)}`,
  });
