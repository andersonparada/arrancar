import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { seEntregaEnMano, type EdicionDePago } from './edicion-de-pago';

/** Los rechazos por la fecha (ya contada o de un mes cerrado) que se salvan anotando hoy con el día real. */
const POR_LA_FECHA = new Set(['dinero_ya_contado', 'mes_de_salida_cerrado', 'periodo_contable_cerrado']);

/** El servidor marca además, con `seAnotaHoy`, el dinero que volvió al anular un pago. Sin dinero ese día, no. */
export function seAnotaHoy(error: unknown): boolean {
  if (!(error instanceof ErrorApi)) return false;
  const detalles = error.detalles as { seAnotaHoy?: boolean } | undefined;
  return POR_LA_FECHA.has(error.codigo) || detalles?.seAnotaHoy === true;
}

/** El día que se guardaría como real: el escrito, solo en las formas en efectivo. */
export const diaPorGuardar = ({ forma, fecha }: EdicionDePago): string => (seEntregaEnMano(forma) ? fecha : '');

/** Lo mismo que se iba a pagar, con fecha de hoy y el día escrito como día en que se entregó. */
export const paraAnotarHoy = (edicion: EdicionDePago): EdicionDePago => ({
  ...edicion,
  fecha: '',
  fechaDeEntrega: edicion.fecha,
});
