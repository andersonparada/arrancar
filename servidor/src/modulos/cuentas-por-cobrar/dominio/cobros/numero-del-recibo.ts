import type { ClaseDeRecibo } from './clases-de-recibo.js';

/** El título y la leyenda fija de cada recibo: ninguno es documento tributario (§4.6 y §6.3). */
export const TEXTOS_DEL_RECIBO: Readonly<Record<ClaseDeRecibo, { titulo: string; leyenda: string }>> = {
  cobro: { titulo: 'Recibo de cobro', leyenda: 'Este recibo no sustituye la factura.' },
  pago_de_control: {
    titulo: 'Recibo de pago',
    leyenda: 'Documento de control interno. No es factura ni documento tributario. No genera crédito fiscal.',
  },
};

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
