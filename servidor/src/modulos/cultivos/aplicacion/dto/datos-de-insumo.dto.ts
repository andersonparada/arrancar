import type { DatosDeInsumo } from '../../dominio/datos-de-insumo.js';

/** Datos de un insumo tal como los ve el usuario en pantalla. */
export interface DatosDeInsumoDto extends DatosDeInsumo {
  articuloNombre: string;
}

/** Lo que se recibe para guardar los datos de un insumo, ya validado en su forma; el artículo va en la ruta. */
export type SolicitudDeDatosDeInsumo = Omit<DatosDeInsumo, 'articuloId'>;
