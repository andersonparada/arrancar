/**
 * En el costo de la siembra, la mano de obra de cada planilla va junta por rubro: el monto de una sola labor deja deducir
 * lo que ganó una persona (`diseno-dia-de-la-cuadrilla.md` §10.5 y §13).
 */
import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';

export interface FilaDeCosto {
  origen: string;
  origenId: string;
  rubroId: string | null;
  esReversa: boolean;
  parcelaId: string | null;
  fechaDelHecho: string;
  monto: string;
}

function sumar<Fila extends FilaDeCosto>(junta: Fila, fila: Fila): Fila {
  return {
    ...junta,
    monto: deCentavos(aCentavos(junta.monto) + aCentavos(fila.monto)),
    parcelaId: junta.parcelaId === fila.parcelaId ? junta.parcelaId : null,
    fechaDelHecho: fila.fechaDelHecho > junta.fechaDelHecho ? fila.fechaDelHecho : junta.fechaDelHecho,
  };
}

/** Las filas de origen `planilla` quedan una por planilla, rubro y signo, con la planilla como su origen. */
export function juntarLaPlanilla<Fila extends FilaDeCosto>(
  filas: readonly Fila[],
  planillaDe: ReadonlyMap<string, string>,
): Fila[] {
  const juntas = new Map<string, Fila>();
  for (const fila of filas) {
    const deLaPlanilla = fila.origen === 'planilla';
    const origenId = (deLaPlanilla && planillaDe.get(fila.origenId)) || fila.origenId;
    const llave = deLaPlanilla ? `${origenId}:${fila.rubroId}:${fila.esReversa}` : `${juntas.size}`;
    const anterior = juntas.get(llave);
    juntas.set(llave, anterior ? sumar(anterior, fila) : { ...fila, origenId });
  }
  return [...juntas.values()];
}
