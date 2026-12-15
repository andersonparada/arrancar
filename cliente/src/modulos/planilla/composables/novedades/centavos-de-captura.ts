/** Una cantidad en texto («2.5») a centésimas enteras (250), para sumar sin errores de decimales. */
export const aCentavos = (cantidad: string | null): number => Math.round(Number(cantidad ?? '0') * 100);

/** Centésimas enteras a texto sin ceros sobrantes: 250 es «2.5» y 300 es «3». */
export const deCentavos = (centavos: number): string => String(centavos / 100);
