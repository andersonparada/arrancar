/** La merma se pregunta «de cada 10» y se guarda como porcentaje con 2 decimales. */

export const mermaDesdeDiez = (deDiez: string): string => String(Math.round(Number(deDiez || '0') * 1000) / 100);

export const diezDesdeMerma = (porcentaje: string): string =>
  Number(porcentaje) ? String(Math.round(Number(porcentaje) * 100) / 1000) : '';

/** Menos de 10 de cada 10 (99.99 % como máximo). */
export const mermaValida = (deDiez: string): boolean =>
  deDiez === '' || (/^\d(\.\d{1,3})?$/.test(deDiez) && Number(deDiez) <= 9.999);
