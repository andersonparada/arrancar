import type { FormaDePagoNuevo, MediosDePago } from '../../servicios/tipos-de-pagos';
import { opcionesDeChequeras } from './opciones-del-pago';

/**
 * La forma con la que se abre el pago: sin ninguna chequera de la que girar (no hay, o se acabaron los cheques),
 * «Transferencia o débito». El usuario puede volver a escoger cheque.
 */
export function formaPropuesta(
  elegida: FormaDePagoNuevo,
  medios: MediosDePago,
  disponibles: readonly FormaDePagoNuevo[],
): FormaDePagoNuevo {
  if (elegida !== 'cheque' || !disponibles.includes('nota_de_debito')) return elegida;
  return opcionesDeChequeras(medios).some(({ deshabilitada }) => !deshabilitada) ? elegida : 'nota_de_debito';
}
