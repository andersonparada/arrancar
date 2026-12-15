/** Lo que Ganadería cuenta de toda la empresa (no solo de las fincas que ve quien cierra) al cerrar la carga inicial. */
export interface LecturasDeCierreDeCarga {
  /** Los animales que estaban en el hato al corte y no tienen pesaje el día de su alta. */
  sinPesoAlAlta(corte: string): Promise<number>;
}
