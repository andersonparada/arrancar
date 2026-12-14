import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { DatosTransferencia } from '../../servicios/transferencias.api';

/** Lo que muestra cada campo de la ventana mientras se registra una transferencia. */
export interface EdicionDeTransferencia {
  abierta: boolean;
  cuentaOrigenId: string | null;
  cuentaDestinoId: string | null;
  fecha: string;
  monto: string | number;
  /** Solo entre cuentas de monedas distintas: lo que entra a la cuenta de destino, en su moneda. */
  montoDestino: string | number;
  /** En una cuenta extranjera: confirma el tipo de cambio de un día anterior. */
  confirmarTipoAnterior: boolean;
  /** Solo si una de las dos cuentas es una tarjeta de crédito; en las demás, `null`. */
  conceptoId: string | null;
  referencia: string;
  observaciones: string;
}

/** La ventana recién abierta, vacía. */
export function edicionDe(): EdicionDeTransferencia {
  return {
    abierta: true,
    cuentaOrigenId: null,
    cuentaDestinoId: null,
    fecha: '',
    monto: '',
    montoDestino: '',
    confirmarTipoAnterior: false,
    conceptoId: null,
    referencia: '',
    observaciones: '',
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeTransferencia = (edicion: EdicionDeTransferencia): DatosTransferencia => ({
  cuentaOrigenId: edicion.cuentaOrigenId ?? '',
  cuentaDestinoId: edicion.cuentaDestinoId ?? '',
  fecha: edicion.fecha,
  monto: textoDeEdicion(edicion.monto),
  conceptoId: edicion.conceptoId,
  referencia: textoONulo(edicion.referencia),
  observaciones: textoONulo(edicion.observaciones),
  ...(textoDeEdicion(edicion.montoDestino) ? { montoDestino: textoDeEdicion(edicion.montoDestino) } : {}),
  ...(edicion.confirmarTipoAnterior ? { confirmarTipoAnterior: true } : {}),
});

/**
 * Cuando las cuentas dejan de ser de monedas distintas, lo que entra se borra para que no viaje. La confirmación del
 * tipo anterior solo se conserva si la moneda común es extranjera: esa transferencia sigue usando el tipo del día.
 */
export function alDejarDeCruzar(edicion: EdicionDeTransferencia, monedaComun: string = MONEDA_BASE): void {
  edicion.montoDestino = '';
  if (monedaComun === MONEDA_BASE) edicion.confirmarTipoAnterior = false;
}
