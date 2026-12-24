/**
 * Un retiro de efectivo y sus pagos son partidas encadenadas: se deshacen todas en su mes original o todas en el mes de
 * la anulación, nunca mezcladas (PL-CHQ-b). Si un pago ya se deshizo en otro mes que el suyo, el retiro no puede
 * anularse «como si nunca hubiera existido».
 */
import { ReglaDeNegocioInfringida } from './errores.js';

/** Un hecho encadenado al retiro: cuándo fue y, si se anuló, cuándo. */
export interface HechoEncadenado {
  /** `AAAA-MM-DD`. */
  fecha: string;
  fechaDeAnulacion: string | null;
}

const mesDe = (fecha: string) => fecha.slice(0, 7);

/** La última fecha de anulación de los hechos deshechos en un mes distinto al suyo; `null` si no hay ninguno. */
export function ultimaAnulacionEnOtroMes(hechos: readonly HechoEncadenado[]): string | null {
  const fechas = hechos.flatMap(({ fecha, fechaDeAnulacion }) =>
    fechaDeAnulacion !== null && mesDe(fechaDeAnulacion) !== mesDe(fecha) ? [fechaDeAnulacion] : [],
  );
  return fechas.sort().at(-1) ?? null;
}

export class RetiroAnuladoAntesQueSusPagos extends ReglaDeNegocioInfringida {
  readonly codigo = 'retiro_anulado_antes_que_sus_pagos';

  constructor(ultima: string) {
    const [anio, mes, dia] = ultima.split('-');
    super(
      `Algo de este retiro (un pago o su liquidación) se deshizo en otro mes, el ${dia}/${mes}/${anio}: anule el retiro desde donde lo registró, con esa fecha o una posterior.`,
      { campo: 'fecha', desde: ultima },
    );
  }
}

/** @throws RetiroAnuladoAntesQueSusPagos si la fecha de la anulación del retiro es anterior a la de sus pagos. */
export function exigirNoAntesDeSusPagos(fecha: string, ultima: string): void {
  if (fecha < ultima) throw new RetiroAnuladoAntesQueSusPagos(ultima);
}
