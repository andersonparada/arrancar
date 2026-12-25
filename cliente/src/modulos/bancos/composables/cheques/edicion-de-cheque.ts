import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { datosDeTercero } from '../comunes/tercero-del-movimiento';
import type { DatosDeEmisionDeCheque } from '../../servicios/cheques.api';

/** Lo que muestra cada campo de la ventana mientras se emite un cheque. */
export interface EdicionDeCheque {
  abierta: boolean;
  cuentaBancariaId: string | null;
  chequeId: string | null;
  fecha: string;
  monto: string | number;
  beneficiario: string;
  /** De quién es el dinero (CT-TER-B). */
  terceroId: string | null;
  noNegociable: boolean;
  paraAbonoEnCuenta: boolean;
  conceptoId: string | null;
  referencia: string;
  observaciones: string;
  /** En una cuenta en moneda extranjera: confirma el tipo de cambio de un día anterior. */
  confirmarTipoAnterior: boolean;
}

/** La ventana recién abierta, vacía, con «No negociable» marcado y «Para abono en cuenta» sin marcar. */
export function edicionDeCheque(): EdicionDeCheque {
  return {
    abierta: true,
    cuentaBancariaId: null,
    chequeId: null,
    fecha: '',
    monto: '',
    beneficiario: '',
    terceroId: null,
    noNegociable: true,
    paraAbonoEnCuenta: false,
    conceptoId: null,
    referencia: '',
    observaciones: '',
    confirmarTipoAnterior: false,
  };
}

/** Lo que se manda al servidor: lo vacío como `null`. */
export const datosDeEmisionDeCheque = (edicion: EdicionDeCheque): DatosDeEmisionDeCheque => ({
  fecha: edicion.fecha,
  monto: textoDeEdicion(edicion.monto),
  beneficiario: edicion.beneficiario.trim(),
  ...datosDeTercero(edicion),
  noNegociable: edicion.noNegociable,
  paraAbonoEnCuenta: edicion.paraAbonoEnCuenta,
  conceptoId: edicion.conceptoId ?? '',
  referencia: textoONulo(edicion.referencia),
  observaciones: textoONulo(edicion.observaciones),
  ...(edicion.confirmarTipoAnterior ? { confirmarTipoAnterior: true } : {}),
});
