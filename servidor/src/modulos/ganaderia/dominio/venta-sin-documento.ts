/** Lo que se necesita de una venta para saber si le falta su documento. */
export interface VentaParaRevisar {
  fecha: string;
  estado: 'vigente' | 'anulado';
  documentoDeVentaId: string | null;
  documentoAnulado: boolean;
}

/** Cómo va el documento de una venta: si falta, cuántos días lleva faltando y si ya pasó el plazo. */
export interface SituacionDelDocumento {
  sinDocumento: boolean;
  diasSinDocumento: number | null;
  enRojo: boolean;
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Los días corridos entre dos fechas `AAAA-MM-DD` (positivo si `hasta` es posterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MILISEGUNDOS_POR_DIA);
}

/**
 * La ley exige el documento al entregar el ganado: una venta vigente sin documento (o con el documento anulado) aparece
 * en «Ventas de ganado sin documento» desde el día siguiente, y pasa a rojo cuando cumple `diasParaLigar`
 * (`diseno-ganaderia.md` §3.9 y C-9).
 */
export function situacionDelDocumento(
  venta: VentaParaRevisar,
  hoy: string,
  diasParaLigar: number,
): SituacionDelDocumento {
  const falta = venta.estado === 'vigente' && (venta.documentoDeVentaId === null || venta.documentoAnulado);
  const dias = diasEntre(venta.fecha, hoy);
  if (!falta || dias < 1) return { sinDocumento: false, diasSinDocumento: null, enRojo: false };
  return { sinDocumento: true, diasSinDocumento: dias, enRojo: dias >= diasParaLigar };
}
