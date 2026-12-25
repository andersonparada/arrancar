import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { datosDeTercero } from '../comunes/tercero-del-movimiento';
import type { EdicionDeCheque } from '../cheques/edicion-de-cheque';
import type { EdicionDeNota } from '../notas/edicion-de-nota';
import type { EdicionDeTransferencia } from '../transferencias/edicion-de-transferencia';
import type { DatosDeSolicitud } from '../../servicios/solicitudes.api';

/** Lo que trae el 409 `requiere_aprobacion`: cuántas personas deben aprobar y la suma que decidió el nivel. */
export interface DetallesDeAprobacion {
  aprobadores: 1 | 2;
  acumulado: string;
  nivel: number;
}

/** Los detalles del 409 `requiere_aprobacion`, o `null` si el error es otro (o viene sin detalles legibles). */
export function detallesDeAprobacion(error: unknown): DetallesDeAprobacion | null {
  if (!(error instanceof ErrorApi) || error.codigo !== 'requiere_aprobacion') return null;
  const { aprobadores, acumulado, nivel } = (error.detalles ?? {}) as Partial<DetallesDeAprobacion>;
  if ((aprobadores !== 1 && aprobadores !== 2) || typeof acumulado !== 'string') return null;
  return { aprobadores, acumulado, nivel: typeof nivel === 'number' ? nivel : aprobadores };
}

/** El aviso que reemplaza al error: dice cuánto suma, quién debe aprobar y qué pasa al enviar. */
export function textoDeAprobacionRequerida({ aprobadores, acumulado }: DetallesDeAprobacion): string {
  const quienes = aprobadores === 1 ? 'la aprobación de otra persona' : 'la aprobación de 2 personas distintas';
  return `Este pago necesita ${quienes}. Con lo ya pagado o pedido al mismo beneficiario suma ${formatearMonto(acumulado)}. Envíelo como solicitud: no se registra hasta que se apruebe.`;
}

const comunes = (edicion: { fecha: string; monto: string | number; referencia: string; observaciones: string }) => ({
  fecha: edicion.fecha,
  monto: textoDeEdicion(edicion.monto),
  referencia: textoONulo(edicion.referencia),
  observaciones: textoONulo(edicion.observaciones),
});

/** La solicitud de un cheque; `chequeraId` es la de la chequera del cheque elegido. */
export const solicitudDeCheque = (edicion: EdicionDeCheque, chequeraId: string): DatosDeSolicitud => ({
  ...comunes(edicion),
  tipo: 'cheque',
  chequeraId,
  beneficiario: edicion.beneficiario.trim(),
  ...datosDeTercero(edicion),
  conceptoId: edicion.conceptoId ?? '',
  noNegociable: edicion.noNegociable,
  paraAbonoEnCuenta: edicion.paraAbonoEnCuenta,
});

/** La solicitud de una nota de débito. */
export const solicitudDeNota = (edicion: EdicionDeNota): DatosDeSolicitud => ({
  ...comunes(edicion),
  tipo: 'nota_de_debito',
  cuentaBancariaId: edicion.cuentaBancariaId ?? '',
  beneficiario: edicion.beneficiario.trim(),
  ...datosDeTercero(edicion),
  conceptoId: edicion.conceptoId ?? '',
});

/** La solicitud de una transferencia. */
export const solicitudDeTransferencia = (edicion: EdicionDeTransferencia): DatosDeSolicitud => ({
  ...comunes(edicion),
  tipo: 'transferencia',
  cuentaOrigenId: edicion.cuentaOrigenId ?? '',
  cuentaDestinoId: edicion.cuentaDestinoId ?? '',
  conceptoId: edicion.conceptoId,
});

/**
 * Por qué esta nota no puede enviarse como solicitud todavía: la solicitud no guarda los datos de intereses ni la
 * marca para Cuentas por pagar, y se perderían sin avisar. `null` si puede.
 */
export function motivoParaNoSolicitarNota(edicion: EdicionDeNota): string | null {
  if (textoDeEdicion(edicion.interesBruto) || textoDeEdicion(edicion.isrRetenido)) {
    return 'Una nota con datos de intereses todavía no puede enviarse como solicitud, porque esos datos se perderían. Quite los intereses y complételos después, corrigiendo la nota ya aprobada.';
  }
  if (edicion.marcarParaCuentasPorPagar) {
    return 'Una nota marcada para Cuentas por pagar todavía no puede enviarse como solicitud. Desmárquela y elija un concepto.';
  }
  return null;
}

/** La solicitud del cheque elegido, o el motivo por el que todavía no puede pedirse (no hay cheque elegido). */
export function solicitudDeChequeElegido(
  edicion: EdicionDeCheque,
  chequeraDe: ReadonlyMap<string, string>,
): DatosDeSolicitud | { motivo: string } {
  const chequeraId = chequeraDe.get(edicion.chequeId ?? '');
  if (chequeraId) return solicitudDeCheque(edicion, chequeraId);
  return { motivo: 'Elija el cheque que se va a emitir antes de enviar la solicitud.' };
}

/** La solicitud de la nota, o el motivo por el que no puede pedirse todavía. */
export function solicitudDeNotaPosible(edicion: EdicionDeNota): DatosDeSolicitud | { motivo: string } {
  const motivo = motivoParaNoSolicitarNota(edicion);
  return motivo ? { motivo } : solicitudDeNota(edicion);
}
