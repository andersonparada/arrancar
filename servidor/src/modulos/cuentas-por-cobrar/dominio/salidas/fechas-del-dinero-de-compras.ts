import type { CausaDeFechaDeHoy } from '../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';

interface DiaPorRevisar {
  /** El día real en que se entregó o se recibió el dinero. */
  fecha: string;
  hoy: string;
  /** La fecha del último conteo; nula si nunca se ha contado. */
  ultimoConteo: string | null;
  mesAbierto: boolean;
}

/**
 * LC-DP-9: la salida o la entrada de una compra va con su día real. Si ese día es anterior al último conteo, o su mes ya
 * cerró, va con la fecha de hoy. El mismo día del conteo se acepta.
 */
export function fechaDelDineroDeLaCompra({ fecha, hoy, ultimoConteo, mesAbierto }: DiaPorRevisar): {
  fecha: string;
  causa: CausaDeFechaDeHoy | null;
} {
  if (ultimoConteo !== null && fecha < ultimoConteo) return { fecha: hoy, causa: 'dia_contado' };
  if (!mesAbierto) return { fecha: hoy, causa: 'mes_cerrado' };
  return { fecha, causa: null };
}

/** La reversa lleva la fecha original si no hay conteo desde ese día (inclusive) y su mes sigue abierto; si no, hoy. */
export function fechaDeLaReversa({ fecha, hoy, ultimoConteo, mesAbierto }: DiaPorRevisar): string {
  const contado = ultimoConteo !== null && ultimoConteo >= fecha;
  return contado || !mesAbierto ? hoy : fecha;
}

/**
 * Al corregir, la reversa y el movimiento nuevo se deciden juntos: cada uno lleva su fecha si nadie contó desde la menor
 * de las dos (inclusive) y los dos meses siguen abiertos; si no, los dos van con la de hoy. Por separado, el dinero
 * saldría dos veces entre una fecha y la otra.
 */
export function causaDeHoyAlCorregir(dias: readonly Omit<DiaPorRevisar, 'hoy'>[]): CausaDeFechaDeHoy | null {
  const contado = dias.some(({ fecha, ultimoConteo }) => ultimoConteo !== null && ultimoConteo >= fecha);
  if (contado) return 'dia_contado';
  return dias.every(({ mesAbierto }) => mesAbierto) ? null : 'mes_cerrado';
}
