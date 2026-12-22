import type { DestinoDeSalidaEnEvento } from '../../../core/contratos/inventarios.contratos.js';

/** A dónde fue un movimiento, también el anulado; sin bodega, lote, cantidades ni textos. */
export type DestinoDeMovimiento = DestinoDeSalidaEnEvento & { readonly vigente: boolean };

/** Las salidas a obra o uso propio de un activo (su costo ya fue al activo). */
export const esDeObra = (d: DestinoDeMovimiento): boolean =>
  d.destino === 'obra_de_activo_fijo' && d.activoFijoId !== null;
