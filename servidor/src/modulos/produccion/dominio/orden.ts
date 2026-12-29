import type { CausaDePerdida, Consumo } from './consumos.js';
import { LoteMalEscrito } from './errores-de-orden.js';

export const MAXIMO_DE_CONSUMOS = 200;

export type EstadoDeOrden = 'abierta' | 'terminada' | 'anulada';

/** Lo que salió de la tanda, en la unidad del rendimiento y en diezmilésimas. */
export interface SalidaDeLaTanda {
  preparada: bigint;
  producida: bigint;
  danada: bigint;
  causaDelDanado: CausaDePerdida | null;
}

export const salieron = ({ producida, danada }: SalidaDeLaTanda) => producida + danada;

export function revisarTanda(tanda: SalidaDeLaTanda): void {
  if (tanda.preparada <= 0n) throw new LoteMalEscrito('Diga para cuántos preparó.');
  if (tanda.danada > 0n && !tanda.causaDelDanado) throw new LoteMalEscrito('Diga por qué se dañó el producto.');
}

/** Con «Se perdió todo» nada va al costo; si salió algo, algo tuvo que usarse. */
export function revisarLoGastado(tanda: SalidaDeLaTanda, consumos: readonly Consumo[]): void {
  if (consumos.length === 0) throw new LoteMalEscrito('Anote lo que se usó.');
  if (consumos.length > MAXIMO_DE_CONSUMOS) {
    throw new LoteMalEscrito(`Un lote admite hasta ${MAXIMO_DE_CONSUMOS} renglones de ingredientes.`);
  }
  const usoAlgo = consumos.some((consumo) => consumo.usada > 0n);
  if (salieron(tanda) === 0n && usoAlgo) {
    throw new LoteMalEscrito('Si se perdió todo, los ingredientes se anotan como perdidos.');
  }
  if (salieron(tanda) > 0n && !usoAlgo) throw new LoteMalEscrito('Anote lo que se usó en lo que salió.');
}
