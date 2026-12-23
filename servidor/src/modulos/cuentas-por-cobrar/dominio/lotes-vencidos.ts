import { RepartoDeLotesIncorrecto } from './errores-de-descarga.js';
import { cantidadComoTexto, cantidadEnDiezmilesimas } from './importes-de-venta.js';

/** Para qué puede salir un lote vencido: nunca para venta al público (Decreto 006-2003). */
export const MOTIVOS_DE_VENCIDO = ['alimento_para_animales', 'reproceso', 'reciclaje', 'otro'] as const;
export type MotivoDeVencido = (typeof MOTIVOS_DE_VENCIDO)[number];

export const NOMBRES_DE_MOTIVOS_DE_VENCIDO: Readonly<Record<MotivoDeVencido, string>> = {
  alimento_para_animales: 'Alimento para animales',
  reproceso: 'Reproceso',
  reciclaje: 'Reciclaje',
  otro: 'Otro',
};

/** El motivo como queda escrito: su nombre o, con «otro», la explicación. `null` si falta. */
export function textoDelMotivo(motivo: MotivoDeVencido | null | undefined, texto?: string | null): string | null {
  if (!motivo) return null;
  if (motivo !== 'otro') return NOMBRES_DE_MOTIVOS_DE_VENCIDO[motivo];
  return texto?.trim() || null;
}

/** Cuánto pide la operación de cada lote, sumando los renglones que lo nombran. */
export function cantidadPorLote(lineas: readonly { loteId: string | null; cantidad: string }[]): Map<string, number> {
  const porLote = new Map<string, number>();
  for (const { loteId, cantidad } of lineas) {
    if (loteId) porLote.set(loteId, (porLote.get(loteId) ?? 0) + cantidadEnDiezmilesimas(cantidad));
  }
  return porLote;
}

/** La cantidad en su forma canónica, para compararla y para la huella de la autorización. */
export const cantidadCanonica = (diezmilesimas: number): string => cantidadComoTexto(diezmilesimas);

/** Lo que se toma de un lote. */
export interface TomaDeLote {
  loteId: string;
  cantidad: string;
}

/**
 * Los renglones con que sale una línea: uno por lote, que deben sumar exactamente lo vendido (no hay descargas
 * parciales). Sin lotes, un solo renglón con todo.
 * @throws RepartoDeLotesIncorrecto
 */
export function renglonesPorLote(
  vendido: string,
  lotes: readonly TomaDeLote[],
): { loteId: string | null; cantidad: string }[] {
  if (lotes.length === 0) return [{ loteId: null, cantidad: vendido }];
  const suma = lotes.reduce((total, lote) => total + cantidadEnDiezmilesimas(lote.cantidad), 0);
  const repetidos = new Set(lotes.map((lote) => lote.loteId)).size !== lotes.length;
  if (repetidos || suma !== cantidadEnDiezmilesimas(vendido)) {
    throw new RepartoDeLotesIncorrecto(cantidadCanonica(cantidadEnDiezmilesimas(vendido)));
  }
  return lotes.map(({ loteId, cantidad }) => ({ loteId, cantidad }));
}

/** Si lo que sale no son los mismos lotes y cantidades que se vendieron. */
export function cambiaronLosLotes(vendidos: readonly TomaDeLote[], salieron: readonly TomaDeLote[]): boolean {
  const firma = (lotes: readonly TomaDeLote[]) =>
    lotes
      .map((lote) => `${lote.loteId}:${cantidadEnDiezmilesimas(lote.cantidad)}`)
      .sort()
      .join('|');
  return vendidos.length > 0 && firma(vendidos) !== firma(salieron);
}
