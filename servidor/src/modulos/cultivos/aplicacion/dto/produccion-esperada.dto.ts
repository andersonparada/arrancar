import type { DatosDeProduccionEsperada } from '../../dominio/produccion-esperada.js';

/** La producción esperada de un coproducto del ciclo, como se ve en pantalla y en el Excel. */
export interface ProduccionEsperadaDto extends DatosDeProduccionEsperada {
  id: string;
  articuloNombre: string;
  /** La unidad base del artículo, con la que se escribe la cantidad. */
  unidadBaseNombre: string;
}

/** Lo que se recibe para guardar la lista completa de producciones esperadas de un ciclo, ya validada en su forma. */
export interface SolicitudDeProduccionesEsperadas {
  producciones: DatosDeProduccionEsperada[];
}
