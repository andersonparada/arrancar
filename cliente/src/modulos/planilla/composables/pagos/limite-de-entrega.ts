import { formatearFecha } from '@/modulos/core/utilidades/formato';

/** El mismo límite que revisa el servidor: aquí solo se adelanta lo que va a responder. */
const DIAS_DE_ADELANTO_ACEPTADOS = 31;

function primerDiaAceptado(desde: string): string {
  const dia = new Date(`${desde}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - DIAS_DE_ADELANTO_ACEPTADOS);
  return dia.toISOString().slice(0, 10);
}

/** El rechazo de un día demasiado anterior a la planilla; `null` si se acepta o aún no se sabe su inicio. */
export function diaMuyAnterior(dia: string, desde: string): string | null {
  if (!dia || !desde || dia >= primerDiaAceptado(desde)) return null;
  return (
    `La fecha ${formatearFecha(dia)} es demasiado anterior a la planilla, que empieza el ${formatearFecha(desde)}. ` +
    `Se acepta desde el ${formatearFecha(primerDiaAceptado(desde))}. Revise el día, el mes y el año. ` +
    'Si entregó dinero antes, regístrelo como anticipo.'
  );
}

/** El rechazo de un pago anterior al retiro del que sale; `null` si se acepta o no sale de un retiro. */
export function diaAntesDelRetiro(dia: string, retiradoEl: string): string | null {
  if (!dia || !retiradoEl || dia >= retiradoEl) return null;
  return `El efectivo se retiró el ${formatearFecha(retiradoEl)}: no pudo pagarse antes.`;
}

/** El aviso de un pago por adelantado, que no lo impide. */
export function avisoAntesDeLaPlanilla(dia: string, desde: string): string | null {
  if (!dia || !desde || dia >= desde) return null;
  return (
    `El ${formatearFecha(dia)} es anterior al inicio de la planilla (${formatearFecha(desde)}). Siga solo si de ` +
    'verdad se pagó por adelantado, por ejemplo vacaciones o aguinaldo.'
  );
}
