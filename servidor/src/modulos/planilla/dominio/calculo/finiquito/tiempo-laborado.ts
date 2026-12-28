import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { diasDelRango, interseccion } from './fechas.js';
import type { RelacionEnCadena } from './tipos.js';

/**
 * Los huecos entre una relación de la cadena y la siguiente: la antigüedad se hereda, pero esos días no se laboraron. Lo
 * anterior a la primera relación conocida sí cuenta (lo declara la antigüedad).
 */
function huecosDeLaCadena(cadena: readonly RelacionEnCadena[]): Periodo[] {
  const ordenadas = [...cadena].sort((a, b) => a.desde.localeCompare(b.desde));
  return ordenadas.slice(1).flatMap((siguiente, i) => {
    const fin = ordenadas[i]!.hasta;
    if (fin === null) return [];
    const hueco = { desde: sumarDias(fin, 1), hasta: sumarDias(siguiente.desde, -1) };
    return hueco.desde <= hueco.hasta ? [hueco] : [];
  });
}

/** Las partes del rango en las que hubo relación: el rango sin los huecos de la cadena. */
export function rangosLaborados(rango: Periodo, cadena: readonly RelacionEnCadena[] = []): Periodo[] {
  const partes: Periodo[] = [];
  let desde = rango.desde;
  for (const hueco of huecosDeLaCadena(cadena)) {
    const comun = interseccion(rango, hueco);
    if (comun === null) continue;
    if (desde < comun.desde) partes.push({ desde, hasta: sumarDias(comun.desde, -1) });
    desde = sumarDias(comun.hasta, 1);
  }
  if (desde <= rango.hasta) partes.push({ desde, hasta: rango.hasta });
  return partes;
}

export const diasDeLosRangos = (rangos: readonly Periodo[]): number =>
  rangos.reduce((suma, rango) => suma + diasDelRango(rango), 0);
