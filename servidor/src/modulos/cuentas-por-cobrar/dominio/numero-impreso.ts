/** Cuántos dígitos lleva el número impreso como mínimo; si lo pasa, crece. */
const DIGITOS_MINIMOS = 6;

/**
 * El número tal como se imprime (§25.6): `CV-000123`, o `CV-2026-000123` si la empresa reinicia cada año (`anio`
 * distinto de cero). Nunca lleva la palabra «serie». Es la foto que se guarda en el documento.
 */
export function numeroImpreso(prefijo: string, { numero, anio }: { numero: number; anio: number }): string {
  const relleno = String(numero).padStart(DIGITOS_MINIMOS, '0');
  return anio === 0 ? `${prefijo}-${relleno}` : `${prefijo}-${anio}-${relleno}`;
}
