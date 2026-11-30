import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { cajas } from './cajas.tablas.js';
import { lista, usuarioActual } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/** Acciones que una segunda persona autoriza (§4.8, §24.8-M y SEG-NC3). */
export const ACCIONES_AUTORIZABLES = [
  'anular_venta',
  'anular_recibo',
  'anular_arqueo',
  'retiro',
  'gasto',
  'descuento',
  'exceder_limite',
  'devolver_otro_medio',
  'aceptar_turno',
  'aceptar_devolucion',
  'anular_cobro_directo',
  'cobro_directo_sobre_tope',
  'devolver_saldo_directo',
  'apagar_funcion',
  'retrofechar_a_anio_cerrado',
] as const;
export type AccionAutorizable = (typeof ACCIONES_AUTORIZABLES)[number];

/** En la caja directa, que nadie tiene asignada, cada quien pide y ve las autorizaciones que solicitó (§24.4). */
const LAS_PROPIAS_EN_LA_DIRECTA = `caja_id in (select c.id from cuentas_por_cobrar.cajas c where c.clase = 'directa') and solicitada_por = ${usuarioActual}`;

/**
 * La autorización de una segunda persona para una operación de caja (§4.8). Se liga a la operación con un hash y se
 * consume una sola vez (`update … where usada_en is null and expira_en > now()`). Sin `delete`; el único cambio
 * permitido es marcarla como usada. Para la caja directa, usa el id de esa caja.
 */
export const autorizacionesDeCaja = esquemaCuentasPorCobrar.table(
  'autorizaciones_de_caja',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cajaId: uuid().notNull(),
    accion: text().$type<AccionAutorizable>().notNull(),
    hashDeOperacion: text().notNull(),
    monto: numeric({ precision: 14, scale: 2 }),
    solicitadaPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    autorizadaPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    autoaprobada: boolean().notNull(),
    expiraEn: timestamp({ withTimezone: true }).notNull(),
    usadaEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'autorizaciones_de_caja_caja_fk',
      columns: [t.cajaId, t.empresaId],
      foreignColumns: [cajas.id, cajas.empresaId],
    }),
    unique('autorizaciones_de_caja_id_empresa_unico').on(t.id, t.empresaId),
    index('autorizaciones_de_caja_caja_idx').on(t.cajaId, t.creadoEn),
    index('autorizaciones_de_caja_autorizada_por_idx').on(t.autorizadaPor),
    index('autorizaciones_de_caja_autoaprobadas_idx').on(t.empresaId, t.autoaprobada, t.creadoEn),
    check('autorizaciones_de_caja_accion_valida', sql`${t.accion} in (${lista(ACCIONES_AUTORIZABLES)})`),
    check('autorizaciones_de_caja_monto_no_negativo', sql`${t.monto} is null or ${t.monto} >= 0`),
    check('autorizaciones_de_caja_hash_valido', sql`${t.hashDeOperacion} ~ '^[0-9a-f]{64}$'`),
    check(
      'autorizaciones_de_caja_autoaprobada_coherente',
      sql`${t.autoaprobada} = (${t.autorizadaPor} = ${t.solicitadaPor})`,
    ),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', LAS_PROPIAS_EN_LA_DIRECTA),
  ],
);
