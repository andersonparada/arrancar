import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, primaryKey, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { conexiones } from '../../../facturacion-fel/infraestructura/persistencia/conexiones.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { cajas } from './cajas.tablas.js';
import { largo, lista, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export const MODOS_FEL = ['certificador', 'transcrito'] as const;
export const TIPOS_DE_DTE_DE_FORMA = ['FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI'] as const;
export const TITULOS_DE_COMPROBANTE = [
  'Comprobante de venta',
  'Nota de venta',
  'Ticket',
  'Comprobante de pedido',
] as const;
export const PLANTILLAS_DE_COMPROBANTE = ['ticket_58', 'ticket_80', 'media_carta'] as const;
export type ModoFel = (typeof MODOS_FEL)[number];
export type ClaseDeForma = 'formal' | 'control';

const restriccionesDeFel = (
  t: Cols<'modoFel' | 'conexionFelId' | 'tipoDte' | 'localidadId' | 'tituloDelComprobante' | 'plantilla'>,
) => [
  // El recibo no es factura: no tiene libro ni partida (C7), así que no se certifica desde aquí.
  check(
    'formas_de_venta_recibo_sin_certificador',
    sql`${t.modoFel} is distinct from 'certificador' or ${t.tipoDte} is distinct from 'RECI'`,
  ),
  check('formas_de_venta_modo_fel_valido', sql`${t.modoFel} is null or ${t.modoFel} in (${lista(MODOS_FEL)})`),
  check(
    'formas_de_venta_conexion_con_certificador',
    sql`coalesce(${t.modoFel} = 'certificador', false) = (${t.conexionFelId} is not null)`,
  ),
  check(
    'formas_de_venta_tipo_dte_valido',
    sql`${t.tipoDte} is null or ${t.tipoDte} in (${lista(TIPOS_DE_DTE_DE_FORMA)})`,
  ),
  check('formas_de_venta_tipo_dte_solo_formal', sql`(${t.modoFel} is null) = (${t.tipoDte} is null)`),
  check('formas_de_venta_localidad_solo_formal', sql`(${t.modoFel} is null) = (${t.localidadId} is null)`),
  check('formas_de_venta_titulo_valido', sql`${t.tituloDelComprobante} in (${lista(TITULOS_DE_COMPROBANTE)})`),
  check('formas_de_venta_plantilla_valida', sql`${t.plantilla} in (${lista(PLANTILLAS_DE_COMPROBANTE)})`),
];

/**
 * Cómo vende la empresa (§3): con configuración FEL la venta es formal; sin ella, de control. La clase se calcula y
 * una llave compuesta con ella impide cambiarla si la forma ya tiene ventas. La numeración de las formas de control
 * vive en `numeraciones_de_control` (§25), no aquí. La conexión con el certificador es de `facturacion-fel` y es
 * siempre de operación. Con «aplica a todas» apagado y sin filas en `formas_por_caja` o `formas_por_usuario`,
 * la forma no es de nadie (§3.3).
 */
export const formasDeVenta = esquemaCuentasPorCobrar.table(
  'formas_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    activa: boolean().notNull().default(true),
    modoFel: text().$type<ModoFel>(),
    clase: text()
      .$type<ClaseDeForma>()
      .notNull()
      .generatedAlwaysAs(sql`case when modo_fel is null then 'control' else 'formal' end`),
    conexionFelId: uuid(),
    /** Con conexión, siempre `operacion`: la llave compuesta impide vender de verdad con una de pruebas. */
    usoDeConexion: text().generatedAlwaysAs(sql`case when conexion_fel_id is null then null else 'operacion' end`),
    tipoDte: text(),
    localidadId: uuid(),
    tituloDelComprobante: text().notNull().default('Comprobante de venta'),
    aplicaATodasLasCajas: boolean().notNull().default(true),
    aplicaATodosLosUsuarios: boolean().notNull().default(true),
    plantilla: text().notNull(),
    admiteCredito: boolean().notNull().default(false),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'formas_de_venta_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'formas_de_venta_conexion_fk',
      columns: [t.conexionFelId, t.empresaId, t.usoDeConexion],
      foreignColumns: [conexiones.id, conexiones.empresaId, conexiones.uso],
    }),
    index('formas_de_venta_conexion_idx')
      .on(t.conexionFelId)
      .where(sql`${t.conexionFelId} is not null`),
    unique('formas_de_venta_id_empresa_unico').on(t.id, t.empresaId),
    unique('formas_de_venta_id_empresa_clase_unico').on(t.id, t.empresaId, t.clase),
    uniqueIndex('formas_de_venta_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    index('formas_de_venta_activa_idx').on(t.empresaId, t.activa),
    index('formas_de_venta_localidad_idx')
      .on(t.localidadId)
      .where(sql`${t.localidadId} is not null`),
    largo('formas_de_venta_nombre_largo', t.nombre, 80),
    ...restriccionesDeFel(t),
    politicaPorEmpresa(),
  ],
);

/** En qué cajas se ofrece una forma que no es de todas, y cuál es la de cada caja por omisión. */
export const formasPorCaja = esquemaCuentasPorCobrar.table(
  'formas_por_caja',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    formaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    predeterminada: boolean().notNull().default(false),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.formaId, t.cajaId] }),
    foreignKey({
      name: 'formas_por_caja_forma_fk',
      columns: [t.formaId, t.empresaId],
      foreignColumns: [formasDeVenta.id, formasDeVenta.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'formas_por_caja_caja_fk',
      columns: [t.cajaId, t.empresaId],
      foreignColumns: [cajas.id, cajas.empresaId],
    }).onDelete('cascade'),
    uniqueIndex('formas_por_caja_predeterminada_unica')
      .on(t.cajaId)
      .where(sql`${t.predeterminada}`),
    index('formas_por_caja_caja_idx').on(t.cajaId),
    politicaPorEmpresa(),
  ],
);

/** Qué usuarios pueden vender con una forma que no es de todos. */
export const formasPorUsuario = esquemaCuentasPorCobrar.table(
  'formas_por_usuario',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    formaId: uuid().notNull(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.formaId, t.usuarioId] }),
    foreignKey({
      name: 'formas_por_usuario_forma_fk',
      columns: [t.formaId, t.empresaId],
      foreignColumns: [formasDeVenta.id, formasDeVenta.empresaId],
    }).onDelete('cascade'),
    index('formas_por_usuario_usuario_idx').on(t.usuarioId),
    politicaPorEmpresa(),
  ],
);
