/** Nombra una lista en pocas palabras: el primero y cuántos más («Pante 3 y 2 más»). */
export function nombrarConResto([primero = '', ...resto]: readonly string[]): string {
  return resto.length === 0 ? primero : `${primero} y ${resto.length} más`;
}
