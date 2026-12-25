import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, integer, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { pagos as pagosAProveedores } from '../../../cuentas-por-pagar/infraestructura/persistencia/pagos.tablas.js';
import { descuentosProgramados } from '../../../planilla/infraestructura/persistencia/descuentos-programados.tablas.js';
import { pagos } from '../../../planilla/infraestructura/persistencia/pagos.tablas.js';
import {
  DESTINOS_DE_SALIDA,
  TIPOS_DE_COMPROBANTE_DE_SALIDA,
  type DestinoDeSalida,
  type EstadoDeSalida,
  type TipoDeComprobanteDeSalida,
} from '../../dominio/salidas/tipos-de-salida.js';
import { conceptosDeCaja } from './catalogos-de-caja.tablas.js';
import { columnasDeAnulacion, largo, largoOpcional, lista, restriccionesDeAnulacion, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'anioDeNumero'
  | 'numero'
  | 'fecha'
  | 'destino'
  | 'efectivo'
  | 'banco'
  | 'cuenta'
  | 'boleta'
  | 'cuentaNormalizada'
  | 'boletaNormalizada'
  | 'conceptoId'
  | 'tipoDeComprobante'
  | 'numeroDeComprobante'
  | 'pagoDePlanillaId'
  | 'anticipoDePlanillaId'
  | 'pagoDeProveedorId'
  | 'entregadoA'
  | 'motivo'
  | 'claveDeIdempotencia'
  | 'hashDelContenido'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

/** Solo letras y números en mayúsculas, para que «A-123 45» y «a12345» sean la misma boleta. */
const normalizado = (columna: string) => sql.raw(`upper(regexp_replace(${columna}, '[^A-Za-z0-9]', '', 'g'))`);

const llaves = (t: T) => [
  foreignKey({
    name: 'salidas_de_valores_concepto_fk',
    columns: [t.conceptoId, t.empresaId],
    foreignColumns: [conceptosDeCaja.id, conceptosDeCaja.empresaId],
  }),
  foreignKey({
    name: 'salidas_de_valores_pago_de_planilla_fk',
    columns: [t.pagoDePlanillaId, t.empresaId],
    foreignColumns: [pagos.id, pagos.empresaId],
  }),
  foreignKey({
    name: 'salidas_de_valores_anticipo_de_planilla_fk',
    columns: [t.anticipoDePlanillaId, t.empresaId],
    foreignColumns: [descuentosProgramados.id, descuentosProgramados.empresaId],
  }),
  foreignKey({
    name: 'salidas_de_valores_pago_de_proveedor_fk',
    columns: [t.pagoDeProveedorId, t.empresaId],
    foreignColumns: [pagosAProveedores.id, pagosAProveedores.empresaId],
  }),
];

const unicosEIndices = (t: T) => [
  unique('salidas_de_valores_id_empresa_unico').on(t.id, t.empresaId),
  unique('salidas_de_valores_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  uniqueIndex('salidas_de_valores_boleta_unica')
    .on(t.empresaId, t.cuentaNormalizada, t.boletaNormalizada)
    .where(sql`${t.destino} = 'banco' and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_idempotencia_unica')
    .on(t.empresaId, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  uniqueIndex('salidas_de_valores_pago_de_planilla_unico')
    .on(t.pagoDePlanillaId)
    .where(sql`${t.pagoDePlanillaId} is not null and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_anticipo_de_planilla_unico')
    .on(t.anticipoDePlanillaId)
    .where(sql`${t.anticipoDePlanillaId} is not null and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_pago_de_proveedor_unico')
    .on(t.pagoDeProveedorId)
    .where(sql`${t.pagoDeProveedorId} is not null and ${t.estado} = 'vigente'`),
  index('salidas_de_valores_fecha_idx').on(t.empresaId, t.fecha),
  index('salidas_de_valores_concepto_idx')
    .on(t.conceptoId)
    .where(sql`${t.conceptoId} is not null`),
];

const delDestino = (t: T) => [
  check('salidas_de_valores_destino_valido', sql`${t.destino} in (${lista(DESTINOS_DE_SALIDA)})`),
  check(
    'salidas_de_valores_banco_completo',
    sql`num_nonnulls(${t.banco}, ${t.cuenta}, ${t.boleta}) = case when ${t.destino} = 'banco' then 3 else 0 end`,
  ),
  check(
    'salidas_de_valores_boleta_con_letras_o_numeros',
    sql`${t.destino} <> 'banco' or (${t.cuentaNormalizada} <> '' and ${t.boletaNormalizada} <> '')`,
  ),
  check(
    'salidas_de_valores_planilla_con_un_pago',
    sql`num_nonnulls(${t.pagoDePlanillaId}, ${t.anticipoDePlanillaId}) = case when ${t.destino} = 'planilla' then 1 else 0 end`,
  ),
  check(
    'salidas_de_valores_proveedor_con_su_pago',
    sql`(${t.destino} = 'proveedor') = (${t.pagoDeProveedorId} is not null)`,
  ),
  check('salidas_de_valores_motivo_obligatorio', sql`${t.destino} not in ('dueno', 'otro') or ${t.motivo} is not null`),
];

/** Del gasto: concepto y el número del comprobante o, si no hay, el motivo. */
const delGasto = (t: T) => [
  check(
    'salidas_de_valores_gasto_con_concepto',
    sql`num_nonnulls(${t.conceptoId}, ${t.tipoDeComprobante}) = case when ${t.destino} = 'gasto' then 2 else 0 end`,
  ),
  check(
    'salidas_de_valores_comprobante_valido',
    sql`${t.tipoDeComprobante} is null or ${t.tipoDeComprobante} in (${lista(TIPOS_DE_COMPROBANTE_DE_SALIDA)})`,
  ),
  check(
    'salidas_de_valores_numero_o_motivo',
    sql`(${t.numeroDeComprobante} is null or ${t.destino} = 'gasto')
      and (${t.tipoDeComprobante} is null or ${t.tipoDeComprobante} = 'ninguno' or ${t.numeroDeComprobante} is not null)
      and (${t.tipoDeComprobante} is distinct from 'ninguno' or ${t.motivo} is not null)`,
  ),
];

const restricciones = (t: T) => [
  check('salidas_de_valores_efectivo_positivo', sql`${t.efectivo} > 0`),
  check(
    'salidas_de_valores_idempotencia_completa',
    sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`,
  ),
  check('salidas_de_valores_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check(
    'salidas_de_valores_fecha_de_anulacion_coherente',
    sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)
      and (${t.fechaDeAnulacion} is null or ${t.fechaDeAnulacion} >= ${t.fecha})`,
  ),
  largo('salidas_de_valores_entregado_a_largo', t.entregadoA, 150),
  largoOpcional('salidas_de_valores_motivo_largo', t.motivo, 300),
  largoOpcional('salidas_de_valores_banco_largo', t.banco, 60),
  largoOpcional('salidas_de_valores_cuenta_larga', t.cuenta, 40),
  largoOpcional('salidas_de_valores_boleta_larga', t.boleta, 60),
  largoOpcional('salidas_de_valores_numero_de_comprobante_largo', t.numeroDeComprobante, 60),
  ...restriccionesDeAnulacion('salidas_de_valores', t, 'anulado'),
];

/**
 * Lo que sale del dinero cobrado sin caja (CXC-DG-C). Nunca se borra ni se corrige: solo se anula. Las de Planilla las
 * crea y las anula Planilla por el mediador, y las de un proveedor, Cuentas por pagar.
 */
export const salidasDeValores = esquemaCuentasPorCobrar.table(
  'salidas_de_valores',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    anioDeNumero: integer().notNull(),
    numero: integer().notNull(),
    fecha: date().notNull(),
    destino: text().$type<DestinoDeSalida>().notNull(),
    efectivo: numeric({ precision: 14, scale: 2 }).notNull(),
    banco: text(),
    cuenta: text(),
    boleta: text(),
    cuentaNormalizada: text().generatedAlwaysAs(normalizado('cuenta')),
    boletaNormalizada: text().generatedAlwaysAs(normalizado('boleta')),
    conceptoId: uuid(),
    tipoDeComprobante: text().$type<TipoDeComprobanteDeSalida>(),
    numeroDeComprobante: text(),
    pagoDePlanillaId: uuid(),
    anticipoDePlanillaId: uuid(),
    pagoDeProveedorId: uuid(),
    entregadoA: text().notNull(),
    motivo: text(),
    claveDeIdempotencia: uuid(),
    hashDelContenido: text(),
    estado: text().$type<EstadoDeSalida>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    ...unicosEIndices(t),
    ...delDestino(t),
    ...delGasto(t),
    ...restricciones(t),
    politicaPorEmpresa(),
  ],
);
