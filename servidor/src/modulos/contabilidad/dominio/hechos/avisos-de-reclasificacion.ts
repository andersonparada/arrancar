/** Lo que dice un hecho cuyo gasto quedó en la contabilidad de otro año (CT-ORI-m, H1). */
import { montoEnTexto } from '../cierre/saldo-legible.js';
import type { AvisoDelHecho } from './plan-de-hecho.js';

export interface GastoSinMover {
  aviso: AvisoDelHecho;
  /** El día en que se completó o se retiró el soporte. */
  fecha: string;
  /** Los años de la contabilidad donde quedó y donde caería el cambio. */
  quedoEn: number;
  caeriaEn: number;
  movidoCentavos: number;
  /** `null`: no se sabe cuánto. */
  sinMoverCentavos: number | null;
}

const enDia = (fecha: string) => fecha.split('-').reverse().join('/');

const loQuePaso = ({ aviso, fecha }: GastoSinMover) =>
  aviso === 'soporte_retirado_de_ejercicio_anterior'
    ? `El soporte se retiró el ${enDia(fecha)}`
    : `El soporte llegó el ${enDia(fecha)}`;

export function textoDelGastoSinMover(gasto: GastoSinMover): string {
  const { quedoEn, caeriaEn, movidoCentavos, sinMoverCentavos } = gasto;
  if (sinMoverCentavos === null)
    return `${loQuePaso(gasto)}, pero el gasto es de ${quedoEn}: no se movió la contabilidad.`;
  if (movidoCentavos > 0)
    return (
      `Se movieron ${montoEnTexto(movidoCentavos)}. Quedaron ${montoEnTexto(sinMoverCentavos)} en la contabilidad de ` +
      `${quedoEn}, que no se movieron.`
    );
  return (
    `${loQuePaso(gasto)}, pero el gasto quedó en la contabilidad de ${quedoEn} y el cambio caería en ${caeriaEn}: ` +
    `no se movieron ${montoEnTexto(sinMoverCentavos)}.`
  );
}

/** Lo que dice un movimiento de otro año cuya reclasificación toca resultados (CT-ORI-n). */
export function textoDelMovimientoDeOtroAnio(quedoEn: number, conPartida: boolean): string {
  const loQuePaso = conPartida
    ? 'la parte de resultados quedó en «Ajustes de ejercicios anteriores».'
    : 'no se hizo partida, porque la utilidad no cambia y solo cambia la clasificación de ese año.';
  return (
    `El movimiento es de ${quedoEn}: ${loQuePaso} Revise con su contador si debe rectificar la declaración de ISR ` +
    'de ese año.'
  );
}
