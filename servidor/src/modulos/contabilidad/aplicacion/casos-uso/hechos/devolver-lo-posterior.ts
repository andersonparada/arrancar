import type { EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Al reprocesar una corrección vieja (CT-ORI-u), lo que deshace puede ser de hechos que llegaron después, con su partida
 * en otro mes (un cambio de concepto). Esos hechos vuelven a `pendiente` para rehacerse en la misma corrida, en orden de
 * llegada y sobre lo que la corrección deje: ninguno queda `contabilizado` sin su partida.
 *
 * @returns si devolvió alguno.
 */
export async function devolverLoPosterior(
  { hechos, pendientes }: Pick<DependenciasDeHechos, 'hechos' | 'pendientes'>,
  { numero }: Pick<EventoParaRegla, 'numero'>,
  deshechas: readonly Partida[],
): Promise<boolean> {
  if (numero === undefined) return false;
  const eventos = deshechas.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
  const posteriores = (await pendientes.porIds(eventos)).filter((evento) => (evento.numero ?? 0) > numero);
  await hechos.volverAPendiente(posteriores.map(({ id }) => id));
  return posteriores.length > 0;
}
