/**
 * Hasta dónde hacia atrás puede caer el día de un pago (dictamen del contador, 2026-12-26): un año o un mes mal escrito
 * movería el ISR retenido y la constancia. Los 31 días no salen de la ley: son el largo máximo de una planilla y cubren
 * los adelantos usuales (vacaciones, aguinaldo). Lo de antes se registra como anticipo.
 */
import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import type { AvisoDePago } from './avisos-de-pago.js';
import { fechaEnPalabras, mesConAnio } from './correccion-de-pago.js';

export const DIAS_DE_ADELANTO_ACEPTADOS = 31;

/** La planilla de un recibo, para medir el día en que se le paga. */
export interface PeriodoDelRecibo {
  nombre: string;
  /** El primer día de su planilla (en una complementaria, el de la original). */
  desde: string;
  /** Solo en un finiquito: el último día de la relación que se liquida. */
  finDeLaRelacion: string | null;
  /** La fecha de la última labor que paga el recibo (días, horas o unidades); `null` o ausente si no paga ninguna. */
  ultimaLabor?: string | null;
}

export class DiaDeEntregaMuyAnterior extends DatoInvalido {
  readonly codigo = 'dia_de_entrega_muy_anterior';

  constructor({ dia, desde, campo }: { dia: string; desde: string; campo: string }) {
    super(
      `La fecha ${fechaEnPalabras(dia)} es demasiado anterior a la planilla, que empieza el ${fechaEnPalabras(desde)}. ` +
        `Se acepta desde el ${fechaEnPalabras(primerDiaAceptado(desde))}. Revise el día, el mes y el año. ` +
        'Si entregó dinero antes, regístrelo como anticipo.',
      { campo },
    );
  }
}

export function primerDiaAceptado(desde: string): string {
  const dia = new Date(`${desde}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - DIAS_DE_ADELANTO_ACEPTADOS);
  return dia.toISOString().slice(0, 10);
}

/** Si el pago junta varias planillas, manda el `desde` más reciente. */
export const inicioQueManda = (periodos: readonly Pick<PeriodoDelRecibo, 'desde'>[]): string | null =>
  periodos.reduce<string | null>((mayor, { desde }) => (mayor === null || desde > mayor ? desde : mayor), null);

/** @throws DiaDeEntregaMuyAnterior */
export function exigirDiaNoMuyAnterior(
  periodos: readonly PeriodoDelRecibo[],
  { dia, campo }: { dia: string; campo: string },
): void {
  const desde = inicioQueManda(periodos);
  if (desde !== null && dia < primerDiaAceptado(desde)) throw new DiaDeEntregaMuyAnterior({ dia, desde, campo });
}

function avisoDeAntesDeLaPlanilla(dia: string, desde: string, conIsr: boolean): AvisoDePago {
  const delIsr = conIsr ? ` El ISR retenido se contará en ${mesConAnio(dia)}.` : '';
  const detalle =
    `El ${fechaEnPalabras(dia)} es anterior al inicio de la planilla (${fechaEnPalabras(desde)}). Siga solo si de ` +
    `verdad se pagó por adelantado, por ejemplo vacaciones o aguinaldo.${delIsr}`;
  return { codigo: 'antes_del_inicio_de_la_planilla', detalle };
}

/** En un finiquito, un día anterior al fin de la relación: ese día todavía no había liquidación. */
function avisosDelFiniquito(periodos: readonly PeriodoDelRecibo[], dia: string): AvisoDePago[] {
  return periodos.flatMap(({ nombre, finDeLaRelacion }) => {
    if (finDeLaRelacion === null || dia >= finDeLaRelacion) return [];
    const detalle =
      `${nombre}: el ${fechaEnPalabras(dia)} es anterior al fin de su relación (${fechaEnPalabras(finDeLaRelacion)}); ` +
      'ese día todavía no había liquidación. Revise la fecha.';
    return [{ codigo: 'antes_del_fin_de_la_relacion', detalle }];
  });
}

/** Pudo ser un adelanto real; si no, el recibo saldría con un día anterior a lo que paga. */
function avisosDeAntesDeLasLabores(periodos: readonly PeriodoDelRecibo[], dia: string): AvisoDePago[] {
  const ultima = periodos.reduce((mayor, { ultimaLabor }) => ((ultimaLabor ?? '') > mayor ? ultimaLabor! : mayor), '');
  if (dia >= ultima) return [];
  const detalle =
    `El ${fechaEnPalabras(dia)} es anterior a trabajos incluidos en este pago (el último es del ` +
    `${fechaEnPalabras(ultima)}). Revise la fecha: el recibo saldrá con ese día. Si solo adelantó una parte, eso se ` +
    'registra como anticipo.';
  return [{ codigo: 'antes_de_lo_trabajado', detalle }];
}

/**
 * Lo que se avisa de un día aceptado que cae antes de la planilla, de lo trabajado que paga o del fin de la relación.
 * No detiene el pago.
 */
export function avisosDelDiaAdelantado(
  periodos: readonly PeriodoDelRecibo[],
  { dia, conIsr }: { dia: string; conIsr: boolean },
): AvisoDePago[] {
  const desde = inicioQueManda(periodos);
  const antes =
    desde !== null && dia < desde
      ? [avisoDeAntesDeLaPlanilla(dia, desde, conIsr)]
      : avisosDeAntesDeLasLabores(periodos, dia);
  return [...antes, ...avisosDelFiniquito(periodos, dia)];
}
