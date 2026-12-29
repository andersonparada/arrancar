/** Sumas de dinero en centavos, para no arrastrar errores de coma flotante en pantalla. */
export const aCentavos = (monto: string | number): number => Math.round(Number(monto) * 100);

export const deCentavos = (centavos: number): string => (centavos / 100).toFixed(2);

export const sumar = (montos: readonly string[]): string =>
  deCentavos(montos.reduce((total, monto) => total + aCentavos(monto), 0));
