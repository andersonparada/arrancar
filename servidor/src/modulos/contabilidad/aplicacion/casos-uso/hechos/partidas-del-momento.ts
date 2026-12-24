import type { OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Las partidas vigentes del origen que un evento puede deshacer: no las que nacieron de un hecho que llegó después que
 * él (el registro devuelto y asignado otra vez conserva su id), que se ven al reprocesarlo. Las de lo recogido se
 * conservan: dicen que la contraria ya está. Sin número, el evento se procesa en línea y nada hay después de él.
 */
export async function vigentesDelMomento(
  { origenes, pendientes }: Pick<DependenciasDeHechos, 'origenes' | 'pendientes'>,
  origen: OrigenDePartida,
  numero: number | undefined,
): Promise<Partida[]> {
  const vigentes = await origenes.vigentesDe(origen);
  if (numero === undefined) return vigentes;
  const eventos = vigentes.flatMap((partida) => partida.instantanea().hechoEventoId ?? []);
  const posteriores = new Set(
    (await pendientes.porIds(eventos)).filter((evento) => (evento.numero ?? 0) > numero).map(({ id }) => id),
  );
  return vigentes.filter((partida) => {
    const { deLoRecogido, hechoEventoId } = partida.instantanea();
    return deLoRecogido || !posteriores.has(hechoEventoId ?? '');
  });
}
