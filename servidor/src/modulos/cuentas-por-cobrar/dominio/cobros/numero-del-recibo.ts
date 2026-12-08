/** La leyenda que lleva todo recibo de cobro: no es un documento tributario. */
export const LEYENDA_DEL_RECIBO = 'Este recibo no sustituye la factura.';

/** Los dígitos mínimos del número impreso: `RC-000123`. */
const DIGITOS_DEL_NUMERO = 6;

/**
 * El número tal como se imprime: `RC-000123`, o `RC-2026-000123` si la empresa reinicia la numeración cada año
 * (`anio` distinto de cero). Se guarda en el cobro como foto: cambiar después el prefijo no altera el pasado (§25.3).
 */
export function numeroImpresoDelRecibo({
  prefijo,
  numero,
  anio,
}: {
  prefijo: string;
  numero: number;
  anio: number;
}): string {
  const anioConGuion = anio === 0 ? '' : `${anio}-`;
  return `${prefijo}-${anioConGuion}${String(numero).padStart(DIGITOS_DEL_NUMERO, '0')}`;
}
