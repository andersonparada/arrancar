import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type { AlmacenDeLotes } from '../../puertos/almacen-de-lotes.js';
import type { ConsultasDeProduccion } from '../../puertos/consultas-de-produccion.js';

/** Lo que usan las órdenes de entrada de producción (lotes) y de ajuste de costo de origen (consultas). */
export interface DependenciasDeProduccion extends DependenciasDelKardex {
  produccion: ConsultasDeProduccion;
  lotes: AlmacenDeLotes;
}
