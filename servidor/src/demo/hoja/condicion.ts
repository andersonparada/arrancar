/** La condición de trabajo que rige un día, de las que tiene la ficha. Puro. */
export interface Condicion {
  salarioBase: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

export const condicionVigente = (condiciones: readonly Condicion[], dia: string): Condicion | null =>
  condiciones.find(
    ({ vigenteDesde, vigenteHasta }) => vigenteDesde <= dia && (vigenteHasta === null || vigenteHasta >= dia),
  ) ?? null;
