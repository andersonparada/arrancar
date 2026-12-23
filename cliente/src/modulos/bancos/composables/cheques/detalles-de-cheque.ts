import { formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Cheque } from '../../servicios/cheques.api';
import { detalleDeApertura } from '../comunes/de-apertura';
import { textoDeCausaDeAnulacion } from '../movimientos/origen-y-causa';

/** Por qué se anuló y con qué aviso; nada si el cheque no está anulado. */
function detallesDeAnulacion(cheque: Cheque): DetalleDeRegistro[] {
  if (!cheque.anuladoEn) return [];
  const causa = textoDeCausaDeAnulacion(cheque.causaDeAnulacion);
  return [
    ...(causa ? [{ etiqueta: 'Causa de anulación', valor: causa }] : []),
    { etiqueta: 'Motivo de anulación', valor: formatearTexto(cheque.motivoDeAnulacion) },
    ...(cheque.aviso ? [{ etiqueta: 'Aviso', valor: cheque.aviso, largo: true }] : []),
  ];
}

/** Lo que muestra la tarjeta de un cheque dentro de su chequera. */
export function detallesDeChequeDeChequera(cheque: Cheque): DetalleDeRegistro[] {
  const apertura = detalleDeApertura(cheque);
  return [
    { etiqueta: 'No negociable', valor: cheque.noNegociable ? 'Sí' : 'No' },
    ...(apertura ? [apertura] : []),
    ...(cheque.paraAbonoEnCuenta ? [{ etiqueta: 'Para abono en cuenta', valor: 'Sí' }] : []),
    ...detallesDeAnulacion(cheque),
  ];
}
