/**
 * Datos de los eventos de abonos, reintegros y condonaciones de Planilla (PL-8d, `docs/modulos/diseno-planilla.md` §37).
 * El dinero va en centavos enteros. Los escucha Contabilidad; las declaraciones de los eventos están en `planilla.contratos.ts`.
 */

import type { ReservaDeLecturaEnLinea } from './contabilidad.contratos.js';

/** La clase del descuento del que sale un abono, un reintegro o una condonación (Contabilidad elige el rol de origen). */
export type ClaseDeDescuentoEnElEvento =
  | 'anticipo'
  | 'deuda_con_el_patrono'
  | 'embargo_alimentos'
  | 'embargo_comun'
  | 'prestamo_de_tercero'
  | 'cuota_sindical'
  | 'otro_voluntario';

/** Lo común de los eventos de un abono o un reintegro: de qué descuento, de quién y por dónde se movió el dinero (PL-8d). */
export interface DatosDeUnMovimientoDeDescuento {
  empresaId: string;
  descuentoId: string;
  /** El abono o el reintegro: es el documento de origen de la partida. */
  movimientoDeDescuentoId: string;
  clase: ClaseDeDescuentoEnElEvento;
  /** El subtipo de la deuda con el patrono; nulo en las demás clases. */
  subtipo: 'prestamo' | 'tienda_o_comisariato' | 'danos' | null;
  /** El tercero del trabajador: el auxiliar de lo que se le cobra o se le devuelve. */
  terceroId: string;
  /** La fecha de la partida: la del movimiento del banco, la del recibido o la del registro (decisión 12). */
  fecha: string;
  movimientoId: string | null;
  /** La cuenta del movimiento de Bancos; nula sin banco. */
  cuentaBancariaId: string | null;
  montoCentavos: number;
}

/** Un abono: el trabajador devuelve lo que debe (efectivo sin Bancos o depósito de Bancos). */
export interface DatosDelAbonoEnElEvento extends DatosDeUnMovimientoDeDescuento {
  forma: 'efectivo' | 'deposito';
}

/** Un reintegro: se le devuelve lo descontado de más (con la planilla o por Bancos). */
export interface DatosDelReintegroEnElEvento extends DatosDeUnMovimientoDeDescuento {
  forma: 'en_planilla' | 'transferencia' | 'cheque' | 'efectivo';
  /** Quien recibió lo retenido (embargo, préstamo de un tercero, sindicato); nulo en anticipos y deudas. */
  beneficiarioTerceroId: string | null;
  /** Solo en el reintegro de un embargo: Contabilidad oculta el beneficiario a quien no tenga el permiso (P-14). */
  reserva: ReservaDeLecturaEnLinea | null;
}

/**
 * Una condonación de anticipo o de deuda con el patrono: la única fuente (A1). Con `ingreso_afecto_en_planilla` la partida
 * sale de la planilla aprobada y el evento no hace partida; con `solo_avisar` queda un pendiente visible.
 */
export interface DatosDeLaCondonacionEnElEvento {
  empresaId: string;
  descuentoId: string;
  condonacionId: string;
  clase: 'anticipo' | 'deuda_con_el_patrono';
  subtipo: 'prestamo' | 'tienda_o_comisariato' | 'danos' | null;
  terceroId: string;
  fecha: string;
  /** Lo condonado; 0 si el saldo se desconoce. */
  montoCentavos: number;
  tratamiento: 'ingreso_afecto_en_planilla' | 'solo_avisar';
  origen: 'terminar' | 'anular' | 'corregir';
}

/**
 * Se anuló una condonación `solo_avisar` registrada por error: Contabilidad da por resueltos el pendiente que dejó el
 * alta y este mismo hecho. La que puso un ingreso en la planilla no se informa: no hay partida ni pendiente.
 */
export interface DatosDeLaCondonacionAnuladaEnElEvento {
  empresaId: string;
  descuentoId: string;
  condonacionId: string;
  terceroId: string;
  fecha: string;
}

/**
 * El patrono le carga al trabajador un daño o una pérdida (CT art. 62, c y d): nace la cuenta por cobrar contra un ingreso.
 * Los demás subtipos no se publican (el préstamo sale de Bancos y la tienda, de Ventas; §37.15, decisión 7).
 */
export interface DatosDeLaDeudaPorDanosEnElEvento {
  empresaId: string;
  descuentoId: string;
  terceroId: string;
  fecha: string;
  montoCentavos: number;
}

/** Se anuló por error de registro una deuda por daños: se reversan las partidas de su alta y de sus aumentos. */
export interface DatosDeLaDeudaAnuladaEnElEvento {
  empresaId: string;
  descuentoId: string;
  fecha: string;
}
