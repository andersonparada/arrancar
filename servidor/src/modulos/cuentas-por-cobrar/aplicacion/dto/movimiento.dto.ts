import type { ConfirmacionDeMovimiento } from '../../dominio/movimiento-de-caja.js';
import type { TipoDeMovimientoDeCaja } from '../../dominio/esperado-del-turno.js';
import type { TipoManual } from '../../dominio/reglas-de-movimientos.js';

/** Movimiento de caja tal como lo ve el usuario; el dinero viaja como texto. */
export interface MovimientoDeCajaDto {
  id: string;
  turnoId: string;
  cajaId: string;
  numero: number;
  anioDeNumero: number;
  tipo: TipoDeMovimientoDeCaja;
  confirmacion: ConfirmacionDeMovimiento;
  confirmadoPor: string | null;
  confirmadoEn: string | null;
  medioId: string;
  medio: string;
  monto: string;
  conceptoId: string | null;
  concepto: string | null;
  descripcion: string | null;
  referencia: string | null;
  fotoArchivoId: string | null;
  documentoDeInventarioId: string | null;
  /** La nota de Bancos que confirmó el depósito. */
  movimientoDeBancoId: string | null;
  movimientoRelacionadoId: string | null;
  estado: 'vigente' | 'anulada';
  creadoPor: string | null;
  /** El nombre de quien lo registró, para mostrarlo en vez del id. */
  creadoPorNombre: string | null;
  creadoEn: string;
}

/** Los renglones de una compra de inventario pagada con la caja: lo que entra a la bodega y lo que costó. */
export interface CompraDesdeCaja {
  bodegaId: string;
  proveedorLibre: string;
  renglones: { articuloId: string; cantidad: string; costoTotal: string }[];
}

/** Lo que se recibe para registrar un movimiento, ya validado en su forma. */
export interface SolicitudDeMovimiento {
  turnoId: string;
  tipo: TipoManual;
  medioId: string;
  monto: string;
  conceptoId: string | null;
  descripcion: string | null;
  referencia: string | null;
  fotoArchivoId: string | null;
  /** La autorización de una segunda persona (retiros y gastos sobre el tope). */
  autorizacionId: string | null;
  claveDeIdempotencia: string | null;
  /** Solo con `compra_de_inventario`. */
  compra: CompraDesdeCaja | null;
}

export interface FiltroDeMovimientos {
  turnoId: string | null;
  cajaId: string | null;
  tipo: TipoDeMovimientoDeCaja | null;
  confirmacion: ConfirmacionDeMovimiento | null;
}

/** Para qué se anula o se rechaza algo, y la autorización cuando la acción la pide. */
export interface SolicitudDeMotivo {
  motivo: string;
}

/**
 * Lo que el depósito necesita de Bancos al confirmarse (VCJ-10): la cuenta que lo recibió (se registra la nota de
 * crédito) **o** el movimiento de Bancos que ya existe (se liga).
 */
export interface DatosDeBancosDelDeposito {
  cuentaBancariaId?: string | null | undefined;
  movimientoDeBancoId?: string | null | undefined;
  /** La fecha de la nota nueva; hoy si falta. */
  fecha?: string | null | undefined;
  /** La boleta o referencia de la nota nueva. */
  referencia?: string | null | undefined;
}

/** Al aceptar un traslado, en qué turno abierto de otra caja entra el dinero; al confirmar un depósito, los datos de Bancos. */
export interface SolicitudDeConfirmacion extends DatosDeBancosDelDeposito {
  turnoDestinoId: string | null;
}
