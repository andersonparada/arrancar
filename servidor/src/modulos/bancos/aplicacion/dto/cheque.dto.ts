import type { LigaDeMovimiento } from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { AvisoDeBancos, LineaDeConcepto } from '../../../core/contratos/bancos.contratos.js';
import type { CausaDeAnulacion, EstadoDelCheque } from '../../dominio/cheque.js';
import type { OrigenDeMovimiento } from '../../dominio/origen-de-movimiento.js';
import type { ParteDeApertura } from '../../dominio/partes-de-apertura.js';
import type { ConversionAcordada, MovimientoDto } from './movimiento.dto.js';

/** Cheque tal como lo ve el usuario en pantalla. */
export interface ChequeDto {
  id: string;
  chequeraId: string;
  numero: number;
  estado: EstadoDelCheque;
  noNegociable: boolean;
  /** «PARA ABONO EN CUENTA» (art. 521), leído de su movimiento; `false` si no se ha emitido. */
  paraAbonoEnCuenta: boolean;
  movimientoId: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  /** Por qué se anuló; `null` si no está anulado. */
  causaDeAnulacion: CausaDeAnulacion | null;
  /** Un aviso fijo según por qué se anuló (extraviado: avisar al banco por escrito); `null` si no lleva. */
  aviso: string | null;
  /** Cuándo se imprimió por primera vez; `null` si no se ha impreso. */
  impresoEn: string | null;
  /** La parte de la carga inicial que es su movimiento (cheque en circulación o posfechado); `null` si se emitió en Arrancar. */
  parteDeApertura: ParteDeApertura | null;
  /** El módulo que generó el cheque (p. ej. `cuentas-por-pagar`); `null` si nació en Bancos o nunca se emitió. */
  moduloDeOrigen: string | null;
  /** Lo calcula el servidor (ver `accionesDeCheque`): si se puede anular. */
  puedeAnular: boolean;
  /** Lo calcula el servidor: si se puede blanquear (emitido, con movimiento limpio). */
  puedeBlanquear: boolean;
  /** Lo calcula el servidor: si se puede imprimir por primera vez (ver `accionesDeCheque`). */
  puedeImprimir: boolean;
  puedeReimprimir: boolean;
  puedePasarAOtroFormulario: boolean;
  puedeDeclararExtraviado: boolean;
  /** Lo calcula el servidor: si se pueden corregir «No negociable» y «Para abono en cuenta». */
  puedeCorregirCondiciones: boolean;
  /** Con qué lo tiene ligado otro módulo: la pantalla explica con ello lo que no ofrece y cómo salir. */
  ligas: readonly LigaDeMovimiento[];
}

/** Lo que se recibe para emitir un cheque, ya validado en su forma. */
export interface SolicitudDeEmisionDeCheque {
  chequeId: string;
  fecha: string;
  monto: string;
  beneficiario: string;
  /** Cliente, proveedor u otro al que se le paga (CT-TER-B). */
  terceroId?: string | null;
  noNegociable: boolean;
  /** «PARA ABONO EN CUENTA» (art. 521); por omisión, no. Solo en cheques. */
  paraAbonoEnCuenta?: boolean;
  referencia: string | null;
  observaciones: string | null;
  /** El concepto que clasifica el pago; un cheque cuenta como débito. Sin él solo si lo emite otro módulo (`origen`). */
  conceptoId?: string;
  /** Solo lo pasan las órdenes de otro módulo (nunca la API): el origen y el reparto por concepto fijos. */
  origen?: OrigenDeMovimiento;
  conceptos?: LineaDeConcepto[];
  /** Solo lo pasa la aprobación de una solicitud (nunca la API): ya pasó por el evaluador, no vuelve a evaluarse. */
  desdeSolicitud?: boolean;
  /** En una cuenta en moneda extranjera: acepta el tipo de cambio anterior a la fecha si falta su publicación. */
  confirmarTipoAnterior?: boolean;
  /** Solo lo pasan las órdenes de otro módulo (nunca la API): la moneda que esperan de la cuenta y lo que acordaron. */
  monedaEsperada?: string;
  acordado?: ConversionAcordada;
}

/** El movimiento del cheque emitido, con los avisos que no bloquean (fondos de un posfechado). */
export type ChequeEmitidoDto = MovimientoDto & { avisos: AvisoDeBancos[] };

/**
 * Un cheque emitido o anulado en la lista de la empresa (los disponibles no
 * aparecen aquí: se ven en su chequera). Trae los datos de su movimiento si
 * llegó a emitirse.
 */
export interface ChequeListadoDto {
  id: string;
  /** La chequera: un lote de impresión es de una sola. */
  chequeraId: string;
  numero: number;
  serie: string | null;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  estado: Exclude<EstadoDelCheque, 'disponible'>;
  noNegociable: boolean;
  paraAbonoEnCuenta: boolean;
  /** La fecha del movimiento; si nunca se emitió, la de su anulación. */
  fecha: string;
  monto: string | null;
  beneficiario: string | null;
  referencia: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  /** Por qué se anuló; `null` si no está anulado. */
  causaDeAnulacion: CausaDeAnulacion | null;
  /** Un aviso fijo según por qué se anuló (extraviado: avisar al banco por escrito); `null` si no lleva. */
  aviso: string | null;
  /** Cuándo se imprimió por primera vez; `null` si no se ha impreso. */
  impresoEn: string | null;
  /** La parte de la carga inicial que es (cheque en circulación o posfechado); `null` si se emitió en Arrancar. */
  parteDeApertura: ParteDeApertura | null;
  /** El módulo que generó el cheque (p. ej. `cuentas-por-pagar`); `null` si nació en Bancos o nunca se emitió. */
  moduloDeOrigen: string | null;
  puedeAnular: boolean;
  puedeBlanquear: boolean;
  puedeImprimir: boolean;
  puedeReimprimir: boolean;
  puedePasarAOtroFormulario: boolean;
  puedeDeclararExtraviado: boolean;
  puedeCorregirCondiciones: boolean;
  ligas: readonly LigaDeMovimiento[];
}

/** Qué cheques listar: emitidos o anulados de una cuenta, entre dos fechas; lo que falte no filtra. */
export interface FiltroDeChequesDeLaEmpresa {
  cuentaBancariaId?: string;
  estado?: Exclude<EstadoDelCheque, 'disponible'>;
  desde?: string;
  hasta?: string;
}

/** El resultado de pasar el pago a otro formulario: el cheque inutilizado, el que recibió el pago y los avisos. */
export interface ChequePasadoDto {
  inutilizado: ChequeDto;
  destino: ChequeDto;
  avisos: string[];
}
