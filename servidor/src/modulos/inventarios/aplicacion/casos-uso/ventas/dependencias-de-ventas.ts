import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type { ConsultasDeVentas } from '../../puertos/consultas-de-ventas.js';

/** Lo que usan las órdenes que Ventas y cobros le pide a Inventarios. */
export interface DependenciasDeVentas extends DependenciasDelKardex {
  ventas: ConsultasDeVentas;
}
