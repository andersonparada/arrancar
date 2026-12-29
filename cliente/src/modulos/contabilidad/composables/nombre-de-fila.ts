/**
 * El mismo concepto puede existir como gasto y como ingreso («Renta de tierra»): la fila dice de qué lado es para no
 * enlazar el ingreso en el gasto.
 */
const LADO_DE_LA_LLAVE: Record<string, string> = { gasto_por_concepto: 'Gasto: ', ingresos_por_ventas: 'Ingreso: ' };

export const nombreDeFila = ({ rol }: { rol: string }, nombre: string): string =>
  `${LADO_DE_LA_LLAVE[rol] ?? ''}${nombre}`;
