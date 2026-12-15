import type { ChequeDeApertura, NotaParaLigar, ParaPagar } from '../../servicios/tipos-de-pagos';
import { avisosDeApertura, avisosDelPago } from './avisos-del-pago';
import { avisosDelChequeDeApertura } from './cheques-de-apertura';
import {
  esFormaDeApertura,
  fechaFijaDeApertura,
  retencionDelPago,
  type EdicionDePago,
  type LineaDelPago,
} from './edicion-de-pago';

/** Si el pago descuenta la retención: no con las formas de apertura ni con tarjeta (la practica el emisor). */
export const descuentaRetencion = (forma: EdicionDePago['forma']): boolean =>
  !esFormaDeApertura(forma) && forma !== 'tarjeta';

/** La retención que la pantalla dice que este pago descuenta (centavos); 0 si la forma no la descuenta. */
export const retencionDeLaVista = (forma: EdicionDePago['forma'], lineas: readonly LineaDelPago[]): number =>
  descuentaRetencion(forma) ? retencionDelPago(lineas) : 0;

/** Lo elegido que cambia lo que se ve: las líneas, la nota o el cheque de Bancos y el día de hoy. */
export interface ContextoDeLaVista {
  lineas: readonly LineaDelPago[];
  nota: NotaParaLigar | null;
  cheque: ChequeDeApertura | null;
  hoy: string;
  tipoAcordado?: string;
}

/** Los avisos de la forma elegida, para leerlos antes de confirmar. */
export function avisosDeLaVista(edicion: EdicionDePago, datos: ParaPagar, contexto: ContextoDeLaVista): string[] {
  const { lineas, nota, cheque, hoy, tipoAcordado } = contexto;
  if (edicion.forma === 'cuenta_de_apertura') return avisosDeApertura(datos);
  if (edicion.forma === 'cheque_de_apertura') {
    return avisosDelChequeDeApertura(cheque, datos.beneficiario ?? 'este proveedor', hoy);
  }
  return avisosDelPago({ edicion, datos, lineas, hoy, nota, tipoAcordado });
}

/** La fecha que se usará sin poder cambiarla: la del cheque de apertura o, con la carga abierta, la de inicio. */
export function fechaFijaDeLaVista(
  edicion: EdicionDePago,
  datos: ParaPagar | null,
  cheque: ChequeDeApertura | null,
): string | null {
  if (edicion.forma === 'cheque_de_apertura') return cheque?.fecha ?? null;
  return datos ? fechaFijaDeApertura(edicion, datos) : null;
}
