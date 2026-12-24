import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { PartidaDeOrigen } from '../servicios/partidas-de-origen.api';

interface SesionQuePuede {
  moduloActivo(clave: string): boolean;
  puede(permiso: string): boolean;
}

/** Solo con el módulo activo y el permiso se pide y se ofrece la partida. */
export const puedeVerPartidas = (sesion: SesionQuePuede): boolean =>
  sesion.moduloActivo('contabilidad') && sesion.puede('contabilidad.partidas.ver');

export interface EnlaceDePartida {
  texto: string;
  destino: { name: string; params: { partidaId: string } };
}

/** «Ver partida»; si el documento tiene varias, cada una con su número para distinguirlas. */
export function enlacesDePartidas(partidas: readonly PartidaDeOrigen[]): EnlaceDePartida[] {
  const conNumero = ({ numero, anioDeNumero }: PartidaDeOrigen): string =>
    numero === null ? 'Ver partida en borrador' : `Ver partida ${numeroConAnio(numero, anioDeNumero, '/')}`;
  return partidas.map((partida) => ({
    texto: partidas.length === 1 ? 'Ver partida' : conNumero(partida),
    destino: { name: 'contabilidad.partidas.ficha', params: { partidaId: partida.id } },
  }));
}
