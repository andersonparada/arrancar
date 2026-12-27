import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import { largoOpcional, lista, restriccionesDeAnulacion, type Cols } from './compartido.js';

export const TIPOS_DE_MOVIMIENTO_DE_CAJA = [
  'ingreso',
  'gasto',
  'compra_de_inventario',
  'retiro',
  'deposito',
  'traslado',
  'abono_de_cartera',
  'devolucion',
] as const;
export const CONFIRMACIONES = ['no_aplica', 'en_transito', 'confirmado', 'rechazado'] as const;
export type TipoDeMovimientoDeCaja = (typeof TIPOS_DE_MOVIMIENTO_DE_CAJA)[number];
export type ConfirmacionDeMovimiento = (typeof CONFIRMACIONES)[number];

export type ColumnasDeMovimiento = Cols<
  | 'id'
  | 'empresaId'
  | 'turnoId'
  | 'cajaId'
  | 'anioDeNumero'
  | 'numero'
  | 'tipo'
  | 'confirmacion'
  | 'confirmadoPor'
  | 'confirmadoEn'
  | 'autorizacionId'
  | 'medioId'
  | 'monto'
  | 'conceptoId'
  | 'descripcion'
  | 'referencia'
  | 'fotoArchivoId'
  | 'movimientoDeBancoId'
  | 'documentoDeInventarioId'
  | 'movimientoRelacionadoId'
  | 'pagoDeVentaId'
  | 'devolucionDeVentaId'
  | 'claveDeIdempotencia'
  | 'hashDelContenido'
  | 'creadoEn'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

type T = ColumnasDeMovimiento;

const checksDeDevolucion = (t: T) => [
  check('movimientos_de_caja_pago_solo_en_devolucion', sql`${t.pagoDeVentaId} is null or ${t.tipo} = 'devolucion'`),
  check(
    'movimientos_de_caja_devolucion_de_venta_sola',
    sql`${t.devolucionDeVentaId} is null or (${t.tipo} = 'devolucion' and num_nonnulls(${t.pagoDeVentaId}, ${t.movimientoRelacionadoId}) = 0)`,
  ),
  // La devolución de una venta o de un recibo queda firme; la de un saldo a favor no lleva ninguno de los dos enlaces.
  check(
    'movimientos_de_caja_devolucion_de_anulacion_firme',
    sql`${t.tipo} <> 'devolucion' or ${t.estado} = 'vigente' or num_nonnulls(${t.pagoDeVentaId}, ${t.movimientoRelacionadoId}) = 0`,
  ),
];

export const checksDeTipo = (t: T) => [
  check('movimientos_de_caja_tipo_valido', sql`${t.tipo} in (${lista(TIPOS_DE_MOVIMIENTO_DE_CAJA)})`),
  check('movimientos_de_caja_confirmacion_valida', sql`${t.confirmacion} in (${lista(CONFIRMACIONES)})`),
  check(
    'movimientos_de_caja_confirmacion_segun_tipo',
    sql`(${t.tipo} in ('deposito', 'traslado')) = (${t.confirmacion} <> 'no_aplica')`,
  ),
  check(
    'movimientos_de_caja_confirmado_coherente',
    sql`(${t.confirmacion} in ('confirmado', 'rechazado')) = (num_nonnulls(${t.confirmadoPor}, ${t.confirmadoEn}) = 2)`,
  ),
  check('movimientos_de_caja_confirmado_completo', sql`(${t.confirmadoPor} is null) = (${t.confirmadoEn} is null)`),
  check(
    'movimientos_de_caja_concepto_en_ingreso_y_gasto',
    sql`${t.tipo} not in ('ingreso', 'gasto') or ${t.conceptoId} is not null`,
  ),
  check('movimientos_de_caja_banco_solo_en_deposito', sql`${t.movimientoDeBancoId} is null or ${t.tipo} = 'deposito'`),
  ...checksDeDevolucion(t),
  check(
    'movimientos_de_caja_inventario_solo_en_compra',
    sql`${t.documentoDeInventarioId} is null or ${t.tipo} = 'compra_de_inventario'`,
  ),
];

export const checksDeDatos = (t: T) => [
  check('movimientos_de_caja_monto_positivo', sql`${t.monto} > 0`),
  check('movimientos_de_caja_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  largoOpcional('movimientos_de_caja_descripcion_largo', t.descripcion, 200),
  largoOpcional('movimientos_de_caja_referencia_largo', t.referencia, 60),
  check(
    'movimientos_de_caja_hash_solo_con_clave',
    sql`${t.hashDelContenido} is null or ${t.claveDeIdempotencia} is not null`,
  ),
  check(
    'movimientos_de_caja_pago_con_clave_lleva_hash',
    sql`${t.tipo} <> 'abono_de_cartera' or ${t.claveDeIdempotencia} is null or ${t.hashDelContenido} is not null`,
  ),
  largoOpcional('movimientos_de_caja_hash_largo', t.hashDelContenido, 64),
  ...restriccionesDeAnulacion('movimientos_de_caja', t),
];
