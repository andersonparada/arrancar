import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { condicionDeAlcance } from '../../../core/base-datos/alcance.js';
import { rolAplicacion } from '../../../core/base-datos/columnas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';

/**
 * Una regularización la ve quien ve la venta que cubre (incluido quien vendió en la caja directa sin tenerla asignada);
 * escribirla directo exige la caja. Registrar y anular desde el Libro de ventas la escriben sus funciones (VCJ-9).
 */
const CON_LA_CAJA = condicionDeAlcance(ALCANCE_DE_CAJAS, 'caja_id');

function politicas(ver: string) {
  const base = { as: 'restrictive', to: rolAplicacion } as const;
  const escribir = sql.raw(CON_LA_CAJA);
  return [
    pgPolicy('ver_con_la_venta', { ...base, for: 'select', using: sql.raw(ver) }),
    pgPolicy('crear_con_la_caja', { ...base, for: 'insert', withCheck: escribir }),
    pgPolicy('cambiar_con_la_caja', { ...base, for: 'update', using: escribir, withCheck: escribir }),
  ];
}

const VE_ALGUNA_VENTA = `exists (select 1 from cuentas_por_cobrar.regularizacion_ventas rv
  where rv.regularizacion_id = regularizaciones.id)`;

/** El encabezado, además, lo ve quien tiene la caja: al escribirlo todavía no tiene ventas. */
export const politicasDeLaRegularizacion = () => politicas(`(${CON_LA_CAJA}) or ${VE_ALGUNA_VENTA}`);

export const politicasDeSusVentas = () =>
  politicas(`exists (select 1 from cuentas_por_cobrar.ventas v where v.id = regularizacion_ventas.venta_id)`);
