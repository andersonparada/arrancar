import type { AnimalParaRevisarCategoria } from '../../dominio/categoria-contra-la-edad.js';

/** Lo que Ganadería cuenta de toda la empresa (no solo de las fincas que ve quien cierra) al cerrar la carga inicial. */
export interface LecturasDeCierreDeCarga {
  /** Los animales que estaban en el hato al corte y no tienen pesaje el día de su alta. */
  sinPesoAlAlta(corte: string): Promise<number>;
  /** Los animales en el hato al corte que tienen fecha de nacimiento, con la categoría que tenían ese día. */
  animalesDelCorte(corte: string): Promise<AnimalParaRevisarCategoria[]>;
}
