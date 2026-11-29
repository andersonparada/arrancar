/**
 * Efecto en resultados, positivo si es ganancia: un activo gana cuando su valor nuevo es mayor que el de libros; un
 * pasivo gana cuando el de libros es mayor que el nuevo (§8.1).
 */
export function efectoDe(sentido: 'activo' | 'pasivo', enLibros: number, valorNuevo: number): number {
  return sentido === 'activo' ? valorNuevo - enLibros : enLibros - valorNuevo;
}
