import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ChequeDeApertura } from '../../servicios/tipos-de-pagos';
import { centavosDe, textoDeCentavos } from '../dinero';
import type { EdicionDePago } from './edicion-de-pago';
import { esPosfechado } from './fechas-del-pago';

/** El valor que significa «no sé cuál fue» en el selector del cheque referido. */
export const SIN_CHEQUE_REFERIDO = '';

/** «Cheque 1523 · Banrural · 15/01/2027 · Q600.00 · a nombre de Ana López», como se elige en las listas. */
export function textoDelChequeDeApertura(cheque: ChequeDeApertura): string {
  const numero = cheque.numero === null ? 'Cheque sin número' : `Cheque ${cheque.numero}`;
  const beneficiario = cheque.beneficiario ? `a nombre de ${cheque.beneficiario}` : 'sin beneficiario';
  return [
    numero,
    cheque.cuentaBancariaNombre,
    formatearFecha(cheque.fecha),
    formatearMonto(cheque.monto),
    beneficiario,
  ].join(' · ');
}

/** Las opciones en el orden del servidor: los del nombre del proveedor primero y después por fecha. */
export function opcionesDeChequesDeApertura(
  cheques: readonly ChequeDeApertura[],
  sinElegir?: string,
): OpcionBuscable<string>[] {
  const opciones = cheques.map((cheque) => ({
    valor: cheque.movimientoId,
    texto: textoDelChequeDeApertura(cheque),
  }));
  return sinElegir ? [{ valor: SIN_CHEQUE_REFERIDO, texto: sinElegir }, ...opciones] : opciones;
}

/** El posfechado que se eligió para pagar, o `null`. */
export const chequeElegido = (edicion: EdicionDePago, cheques: readonly ChequeDeApertura[]): ChequeDeApertura | null =>
  edicion.forma === 'cheque_de_apertura'
    ? (cheques.find(({ movimientoId }) => movimientoId === edicion.movimientoId) ?? null)
    : null;

/** Lo que falta (negativo) o sobra (positivo) para igualar el monto del cheque, en centavos. */
export function diferenciaConElCheque(totalCentavos: number, cheque: ChequeDeApertura): number {
  return totalCentavos - (centavosDe(cheque.monto) ?? 0);
}

/** Lo que se dice bajo el cheque elegido: si los documentos suman justo su monto o cuánto falta o sobra. */
export function textoDeLaSumaConElCheque(totalCentavos: number, cheque: ChequeDeApertura): string {
  const diferencia = diferenciaConElCheque(totalCentavos, cheque);
  if (diferencia === 0) return 'Los documentos suman exactamente el monto del cheque.';
  const cuanto = formatearMonto(textoDeCentavos(Math.abs(diferencia)));
  return diferencia < 0 ? `Faltan ${cuanto} para igualar el cheque.` : `Sobran ${cuanto} para igualar el cheque.`;
}

/** El error del cheque de apertura: elegirlo y sumar su monto exacto (es un solo pago). `null` si está bien. */
export function errorDelChequeDeApertura(cheque: ChequeDeApertura | null, totalCentavos: number): string | null {
  if (!cheque) return 'Escoja el cheque posfechado de la carga inicial con el que se pagaron estas facturas.';
  const diferencia = diferenciaConElCheque(totalCentavos, cheque);
  if (diferencia === 0) return null;
  const monto = formatearMonto(cheque.monto);
  const cuanto = formatearMonto(textoDeCentavos(Math.abs(diferencia)));
  return diferencia < 0
    ? `El cheque es de ${monto}: faltan ${cuanto} en los documentos. Súbalos hasta que sumen el monto del cheque.`
    : `El cheque es de ${monto}: sobran ${cuanto} en los documentos. Bájelos hasta que sumen el monto del cheque.`;
}

/**
 * Lo que se le dice al elegir el cheque, sin bloquear: si está a nombre de otra persona, y cómo queda el pago según la
 * fecha del cheque (comprometido hasta ella o pagado en ella).
 */
export function avisosDelChequeDeApertura(cheque: ChequeDeApertura | null, proveedor: string, hoy: string): string[] {
  if (!cheque) return [];
  const fecha = formatearFecha(cheque.fecha);
  const deOtro = cheque.delMismoNombre
    ? []
    : [
        `El cheque está a nombre de ${cheque.beneficiario ?? 'nadie'}, no de ${proveedor}. Se puede ligar igual: revise que sea el cheque correcto.`,
      ];
  const cuando = esPosfechado(cheque.fecha, hoy)
    ? `El cheque lleva fecha ${fecha}: los documentos quedan comprometidos hasta esa fecha y se dan por pagados en ella.`
    : `El cheque lleva fecha ${fecha}, que ya pasó: los documentos quedan pagados en esa fecha.`;
  return [...deOtro, cuando, 'El monto y la fecha son los del cheque: no se pueden cambiar aquí.'];
}

/** Qué muestra el panel de cheques: la carga, el fallo (nunca como «lista vacía»), la lista vacía o la lista. */
export function estadoDelPanelDeCheques(
  cargando: boolean,
  error: string,
  cantidad: number,
): 'cargando' | 'error' | 'vacio' | 'lista' {
  if (cargando) return 'cargando';
  if (error) return 'error';
  return cantidad === 0 ? 'vacio' : 'lista';
}
