import { sql } from 'drizzle-orm';
import { foreignKey, index, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import { pagosDeDocumentos as pagosDeCompras } from '../../../libro-de-compras/infraestructura/persistencia/pagos-de-documentos.tablas.js';
import { pagos as pagosAProveedores } from '../../../cuentas-por-pagar/infraestructura/persistencia/pagos.tablas.js';
import { descuentosProgramados } from '../../../planilla/infraestructura/persistencia/descuentos-programados.tablas.js';
import { pagos } from '../../../planilla/infraestructura/persistencia/pagos.tablas.js';
import { conceptosDeCaja } from './catalogos-de-caja.tablas.js';
import type { Cols } from './compartido.js';

export type T = Cols<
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
  | 'pagoDeCompraId'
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

/** Con los pagos a proveedores: los de Cuentas por pagar y los del Libro de compras. */
const deLasCompras = (t: T) => [
  foreignKey({
    name: 'salidas_de_valores_pago_de_proveedor_fk',
    columns: [t.pagoDeProveedorId, t.empresaId],
    foreignColumns: [pagosAProveedores.id, pagosAProveedores.empresaId],
  }),
  foreignKey({
    name: 'salidas_de_valores_pago_de_compra_fk',
    columns: [t.pagoDeCompraId, t.empresaId],
    foreignColumns: [pagosDeCompras.id, pagosDeCompras.empresaId],
  }),
];

/** Las llaves, los únicos y los índices de las salidas de valores. */
export const llaves = (t: T) => [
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
  ...deLasCompras(t),
];

/** Cada pago de otro módulo tiene a lo sumo una salida vigente. */
const unaPorPago = (t: T) => [
  uniqueIndex('salidas_de_valores_pago_de_planilla_unico')
    .on(t.pagoDePlanillaId)
    .where(sql`${t.pagoDePlanillaId} is not null and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_anticipo_de_planilla_unico')
    .on(t.anticipoDePlanillaId)
    .where(sql`${t.anticipoDePlanillaId} is not null and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_pago_de_proveedor_unico')
    .on(t.pagoDeProveedorId)
    .where(sql`${t.pagoDeProveedorId} is not null and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_pago_de_compra_unico')
    .on(t.pagoDeCompraId)
    .where(sql`${t.pagoDeCompraId} is not null and ${t.estado} = 'vigente'`),
];

const paraBuscar = (t: T) => [
  index('salidas_de_valores_fecha_idx').on(t.empresaId, t.fecha),
  index('salidas_de_valores_concepto_idx')
    .on(t.conceptoId)
    .where(sql`${t.conceptoId} is not null`),
];

export const unicosEIndices = (t: T) => [
  unique('salidas_de_valores_id_empresa_unico').on(t.id, t.empresaId),
  unique('salidas_de_valores_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  uniqueIndex('salidas_de_valores_boleta_unica')
    .on(t.empresaId, t.cuentaNormalizada, t.boletaNormalizada)
    .where(sql`${t.destino} = 'banco' and ${t.estado} = 'vigente'`),
  uniqueIndex('salidas_de_valores_idempotencia_unica')
    .on(t.empresaId, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  ...unaPorPago(t),
  ...paraBuscar(t),
];
