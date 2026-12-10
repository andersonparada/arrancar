/** El día `dias` después de `fecha` (`AAAA-MM-DD`). */
export function sumarDias(fecha: string, dias: number): string {
  const resultado = new Date(`${fecha}T00:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}

/** Un insumo aplicado: cuándo y los días de carencia que tenía su registro fitosanitario. */
export interface InsumoConCarencia {
  fecha: string;
  /** Nulo si el insumo no tiene el dato (no aporta a la carencia); 0 es una carencia que vence el mismo día. */
  diasDeCarencia: number | null;
}

/**
 * La fecha hasta la que no se cosecha (§7): la mayor de las fechas de aplicación más sus días de carencia. Nula si
 * ningún insumo trae el dato.
 */
export function fechaDeCarencia(insumos: readonly InsumoConCarencia[]): string | null {
  let mayor: string | null = null;
  for (const { fecha, diasDeCarencia } of insumos) {
    if (diasDeCarencia === null) continue;
    const hasta = sumarDias(fecha, diasDeCarencia);
    if (mayor === null || hasta > mayor) mayor = hasta;
  }
  return mayor;
}
