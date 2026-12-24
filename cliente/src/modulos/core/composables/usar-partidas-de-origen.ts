import { apiPartidasDeOrigen, type PartidaDeOrigen } from '../servicios/partidas-de-origen.api';
import { usarCarga } from './usar-carga';

/** Las partidas que generó un documento; no pide nada si no se pueden ver. */
export function usarPartidasDeOrigen(puede: boolean, { origen, documentoId }: { origen: string; documentoId: string }) {
  const traer = async (): Promise<PartidaDeOrigen[]> =>
    puede ? (await apiPartidasDeOrigen.de(origen, documentoId)).elementos : [];
  return usarCarga<PartidaDeOrigen[]>(traer, [], 'No se pudo buscar la partida.');
}
