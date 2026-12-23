/** Los trozos de SQL que comparten los reportes de descuentos y anticipos. */
import { sql, type SQL } from 'drizzle-orm';

/** El trabajador de un descuento (alias `d`) y su nombre, bajo los alias `t` y `te`. */
export const DEL_DESCUENTO = sql.raw(
  `join planilla.trabajadores t on t.id = d.trabajador_id join terceros.terceros te on te.id = t.tercero_id`,
);

/** El día en Guatemala de una marca de tiempo: la base guarda UTC y de noche ya sería «mañana». */
export const dia = (columna: string): SQL => sql.raw(`(${columna} at time zone 'America/Guatemala')::date`);

export const CLASE_DE_DESCUENTO = sql.raw(
  `case d.clase when 'anticipo' then 'Anticipo' when 'deuda_con_el_patrono' then 'Deuda con el patrono' else d.clase end`,
);

export const SUBTIPO_DE_DEUDA = sql.raw(`case d.subtipo_de_deuda when 'prestamo' then 'Préstamo'
  when 'tienda_o_comisariato' then 'Tienda o comisariato' when 'danos' then 'Daños' end`);

/** Sin `planilla.embargos.ver`, los embargos no salen ni se suman (§37.23, punto 12). `alias` es el del descuento. */
export const sinReservados = (verEmbargos: boolean, alias = 'd'): SQL =>
  verEmbargos ? sql`true` : sql.raw(`${alias}.clase not in ('embargo_alimentos', 'embargo_comun')`);
