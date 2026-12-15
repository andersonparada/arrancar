/** Lo que hace falta para sacar a un animal del hato, o para devolverlo. */
export interface SalidaDelAnimal {
  animalId: string;
  bajaId: string;
  fecha: string;
}

/**
 * Lo que una baja cambia del animal, junto en la transacción (`diseno-ganaderia.md` §3.9): lo marca dado de baja y cierra
 * a esa fecha su ubicación, categoría, propiedad, lote y lactancia. Anular la baja lo deshace. La seguridad por empresa
 * y por finca (RLS) limita lo que se ve.
 */
export interface VidaEnElHato {
  /** La fecha más reciente en que empezó algo del animal (alta, categoría, ubicación, propiedad, lote o lactancia). */
  ultimoMovimiento(animalId: string): Promise<string>;
  darDeBaja(salida: SalidaDelAnimal): Promise<void>;
  /** Reabre lo que la baja cerró y devuelve al animal al hato. */
  reintegrar(salida: SalidaDelAnimal): Promise<void>;
}
