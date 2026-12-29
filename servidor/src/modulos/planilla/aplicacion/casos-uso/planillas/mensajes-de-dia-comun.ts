/** Cómo arreglar a mano en «Novedades» lo que la planilla no puede resolver sola (dictamen laboral del 28-12-2026). */

/** El módulo desde el que se anotó el día común; nulo si se escribió a mano. */
type AnotadoEn = 'jornada' | 'dia' | null;

/** Una planilla calculada ya usa las novedades: sin volverla a borrador, «Novedades» no deja anularlas. */
export const A_BORRADOR = 'Vuelva la planilla a borrador («Volver a borrador»).';

const DONDE = { jornada: 'la jornada de cuadrilla', dia: 'El día de la cuadrilla' } as const;

export const fechaEnTexto = (fecha: string): string => fecha.split('-').reverse().join('/');

/**
 * Un medio asueto ya recargado que pasó a día entero. Lo anotado desde una jornada o desde El día no se anula en
 * «Novedades»: se quita allí.
 */
export function comoRehacerElDiaEntero(dia: { nombre: string; fecha: string }, donde: AnotadoEn): string {
  const inicio = `El trabajo de ${dia.nombre} del ${fechaEnTexto(dia.fecha)} ya está anotado por horas, junto a un día común`;
  const arreglo =
    donde === null
      ? 'En «Novedades» anule las dos novedades y anote de nuevo lo que hizo ese día (el día o las unidades).'
      : `Ese día común se anotó desde ${DONDE[donde]}. Anule las horas en «Novedades», quite ese día en ${DONDE[donde]} ` +
        'y anote en «Novedades» lo que hizo (el día o las unidades).';
  return `${inicio}. ${A_BORRADOR} ${arreglo} Calcule la planilla y use «Pagar con recargo»: así se paga con su precio.`;
}

/**
 * A destajo, el asueto que quedó de medio día: las horas de «Novedades» pagarían la hora mínima. Se anotan las unidades del
 * día y la planilla pregunta cuántas fueron de la tarde (PL-MED).
 */
export const comoAnotarElMedioAsuetoADestajo = (nombre: string): string =>
  `${nombre} trabajó a destajo y el asueto quedó de medio día. ${A_BORRADOR} En «Novedades» anule sus horas y ` +
  'anote todas las unidades del día. Calcule la planilla y diga cuántas fueron de la tarde: así se paga lo producido ' +
  'en la tarde con 50 % más.';
