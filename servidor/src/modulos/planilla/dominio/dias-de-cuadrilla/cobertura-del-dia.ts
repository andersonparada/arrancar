import { sumarDias } from '../periodos-de-planilla.js';
import type { AsistenciaAnotada, CoberturaAMano } from './dias-sin-anotar.tipos.js';

/** Una asistencia que dice por sí sola qué pasó ese día. */
const loExplica = ({ situacion, conCausa }: AsistenciaAnotada): boolean => situacion !== 'presente' || conCausa;

function parteAMano({ fecha: desde, dias }: CoberturaAMano, fecha: string): number {
  if (dias < 1) return desde === fecha ? dias : 0;
  return fecha >= desde && fecha <= sumarDias(desde, Math.ceil(dias) - 1) ? 1 : 0;
}

/**
 * Si de esa fecha queda algo sin explicar: ni una ausencia, ni un permiso, ni «Hoy no le tocaba», y lo trabajado no llega
 * al día entero. El medio día sin causa cuenta.
 */
export function quedaSinExplicar(
  fecha: string,
  delDia: readonly AsistenciaAnotada[],
  aMano: readonly CoberturaAMano[],
): boolean {
  if (delDia.some(loExplica)) return false;
  const trabajado = delDia.reduce((suma, { parte }) => suma + parte, 0);
  return aMano.reduce((suma, cubre) => suma + parteAMano(cubre, fecha), trabajado) < 1;
}
