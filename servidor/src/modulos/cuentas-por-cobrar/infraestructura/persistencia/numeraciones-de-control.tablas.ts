import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cajas } from './cajas.tablas.js';
import { largo, lista, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';

export const DOCUMENTOS_NUMERADOS = ['venta', 'recibo_de_pago', 'recibo_de_cobro'] as const;
export type DocumentoNumerado = (typeof DOCUMENTOS_NUMERADOS)[number];

/** Un valor que nunca es un id real: hace que «sin forma» o «sin caja» cuenten como iguales en el único. */
const SIN_ID = `'00000000-0000-0000-0000-000000000000'::uuid`;

type T = Cols<
  'id' | 'empresaId' | 'nombre' | 'documento' | 'formaId' | 'claseDeForma' | 'cajaId' | 'prefijo' | 'activa'
>;

const llaves = (t: T) => [
  foreignKey({
    name: 'numeraciones_de_control_forma_fk',
    columns: [t.formaId, t.empresaId, t.claseDeForma],
    foreignColumns: [formasDeVenta.id, formasDeVenta.empresaId, formasDeVenta.clase],
  }),
  foreignKey({
    name: 'numeraciones_de_control_caja_fk',
    columns: [t.cajaId, t.empresaId],
    foreignColumns: [cajas.id, cajas.empresaId],
  }),
];

const unicos = (t: T) => [
  unique('numeraciones_de_control_id_empresa_unico').on(t.id, t.empresaId),
  unique('numeraciones_de_control_id_empresa_forma_unico').on(t.id, t.empresaId, t.formaId),
  unique('numeraciones_de_control_id_empresa_documento_unico').on(t.id, t.empresaId, t.documento),
  uniqueIndex('numeraciones_de_control_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
  unique('numeraciones_de_control_prefijo_unico').on(t.empresaId, t.prefijo),
  uniqueIndex('numeraciones_una_activa')
    .on(
      t.empresaId,
      t.documento,
      sql`coalesce(${t.formaId}, ${sql.raw(SIN_ID)})`,
      sql`coalesce(${t.cajaId}, ${sql.raw(SIN_ID)})`,
    )
    .where(sql`${t.activa}`),
];

const indices = (t: T) => [
  index('numeraciones_de_control_activa_idx').on(t.empresaId, t.activa),
  index('numeraciones_de_control_forma_idx').on(t.formaId),
  index('numeraciones_de_control_caja_idx')
    .on(t.cajaId)
    .where(sql`${t.cajaId} is not null`),
];

const checks = (t: T) => [
  largo('numeraciones_de_control_nombre_largo', t.nombre, 80),
  check('numeraciones_de_control_documento_valido', sql`${t.documento} in (${lista(DOCUMENTOS_NUMERADOS)})`),
  check('numeraciones_de_control_forma_solo_en_ventas', sql`(${t.documento} = 'venta') = (${t.formaId} is not null)`),
  check('numeraciones_de_control_clase_de_forma_control', sql`${t.claseDeForma} = 'control'`),
  check('numeraciones_de_control_clase_con_forma', sql`(${t.formaId} is null) = (${t.claseDeForma} is null)`),
  check('numeraciones_de_control_prefijo_valido', sql`${t.prefijo} ~ '^[A-Z0-9]{2,6}$'`),
];

/**
 * Numeración de control (§25): prefijo y correlativo de lo que se entrega a un tercero sin ser documento tributario
 * (ventas de control, recibos de pago y de cobro). Sin rango, vigencia ni avisos de agotamiento: es solo control. El
 * correlativo vive en `core.correlativos` con la clave `cuentas-por-cobrar.numeraciones.<id>`. Sin alcance por caja:
 * «la de la caja; si no hay, la general» decide por ausencia de fila y no puede depender de lo que el usuario ve.
 */
export const numeracionesDeControl = esquemaCuentasPorCobrar.table(
  'numeraciones_de_control',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    documento: text().$type<DocumentoNumerado>().notNull(),
    formaId: uuid(),
    claseDeForma: text().$type<'control'>(),
    cajaId: uuid(),
    prefijo: text().notNull(),
    activa: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llaves(t), ...unicos(t), ...indices(t), ...checks(t), politicaPorEmpresa()],
);
