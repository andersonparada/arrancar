import type { DestinoDeSalidaEnEvento } from '../../../core/contratos/inventarios.contratos.js';
import type { UsoDeLaObra } from '../documento.js';

/** A dónde fue un movimiento, también el anulado; sin bodega, lote, cantidades ni textos. */
export type DestinoDeMovimiento = DestinoDeSalidaEnEvento & {
  readonly vigente: boolean;
  /** Define la clase del costo que recibe el activo. */
  readonly usoDeLaObra: UsoDeLaObra | null;
};

/** Lo que de un destino viaja en los eventos. */
export function destinoParaElEvento(destino: DestinoDeMovimiento): DestinoDeSalidaEnEvento {
  const { vigente: _vigente, usoDeLaObra: _uso, ...resto } = destino;
  return resto;
}

/** Las salidas a obra o uso propio de un activo (su costo ya fue al activo). */
export const esDeObra = (d: DestinoDeMovimiento): boolean =>
  d.destino === 'obra_de_activo_fijo' && d.activoFijoId !== null;
