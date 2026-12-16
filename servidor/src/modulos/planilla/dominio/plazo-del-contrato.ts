import type { DatosDeRelacion, TerminacionDeRelacion } from './datos-de-relacion.js';

/** Lo del contrato que hace falta para comparar la fecha de fin con la pactada. */
export type PlazoDelContrato = Pick<DatosDeRelacion, 'modalidadDelPlazo' | 'fechaDeFinEstimada'>;

const esPlazoPorFecha = (
  plazo: PlazoDelContrato,
): plazo is { modalidadDelPlazo: 'fecha'; fechaDeFinEstimada: string } =>
  plazo.modalidadDelPlazo === 'fecha' && plazo.fechaDeFinEstimada !== null;

/**
 * ¿La terminación dice «fin de plazo u obra» antes de la fecha pactada? Solo se compara con la modalidad `fecha`: con
 * `hecho` u obra determinada la fecha es una estimación y el contrato puede acabar antes (la cosecha que termina). Un
 * fin de plazo anticipado es en derecho una terminación sin justa causa (CT arts. 25 b y 84): no se registra como tal.
 */
export function finDePlazoAntesDeLaFechaPactada(plazo: PlazoDelContrato, terminacion: TerminacionDeRelacion): boolean {
  return (
    terminacion.causaDeFin === 'fin_de_plazo_u_obra' &&
    esPlazoPorFecha(plazo) &&
    terminacion.fechaDeFin < plazo.fechaDeFinEstimada
  );
}

/** ¿La relación a plazo por fecha siguió pasada la fecha pactada? Se tiene por indefinida (CT art. 26). */
export function terminoPasadoElPlazoPactado(plazo: PlazoDelContrato, fechaDeFin: string): boolean {
  return esPlazoPorFecha(plazo) && fechaDeFin > plazo.fechaDeFinEstimada;
}
