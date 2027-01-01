import { CAUSA_DE_MERMA, type CausaDeAjuste } from './ajuste.js';
import { aDiezmilesimas } from './decimales.js';
import type { RespaldoDeMargen } from './margen-de-merma.js';
import { REGIMENES_DE_IVA_CON_DEBITO } from './regla-de-iva.js';

/**
 * Sin dictamen de un experto solo separa la merma quien no tiene débito de IVA ni paga ISR sobre utilidades (INV-MERMA,
 * A2). Sin datos fiscales se asume el régimen general.
 */
export function exigeDictamen(regimenDeIva: string | null, regimenDeIsr: string | null): boolean {
  return REGIMENES_DE_IVA_CON_DEBITO.includes(regimenDeIva ?? 'general') || regimenDeIsr === 'utilidades';
}

/** Por qué un artículo con porcentaje se quedó sin merma. */
export const SIN_MERMA_POR = [
  'sin_conteo_anterior',
  'falta_dictamen',
  'margen_vencido',
  'margen_anulado',
  'ajuste_pendiente',
  'sin_ventas',
] as const;

export type SinMermaPor = (typeof SIN_MERMA_POR)[number];

/** Lo que se sabe de un artículo al cerrar el conteo; las cantidades, en diezmilésimas. */
export interface HechosDeLaMerma {
  falto: bigint;
  vendido: bigint;
  /** El del margen del artículo, con hasta 3 decimales; nulo si no hay ninguno. */
  porcentaje: string | null;
  respaldo: RespaldoDeMargen | null;
  hayConteoAnterior: boolean;
  ajustePendiente: boolean;
  /** El margen que tenía el artículo ya no vale en la fecha del conteo: venció o se anuló. */
  margenPerdido?: 'vencido' | 'anulado' | null;
}

export interface ResultadoDeMerma {
  tope: bigint;
  merma: bigint;
  sinMermaPor: SinMermaPor | null;
}

/** El primer motivo, en orden, por el que no se separa nada; nulo si sí se separa. */
function motivoSinMerma(hechos: HechosDeLaMerma, exige: boolean): SinMermaPor | null {
  if (!hechos.hayConteoAnterior) return 'sin_conteo_anterior';
  if (hechos.porcentaje === null || (exige && hechos.respaldo !== 'dictamen')) return 'falta_dictamen';
  if (hechos.margenPerdido) return `margen_${hechos.margenPerdido}`;
  if (hechos.ajustePendiente) return 'ajuste_pendiente';
  return hechos.vendido > 0n ? null : 'sin_ventas';
}

/** El tope es el porcentaje sobre lo vendido, cortado a 4 decimales; la merma, lo que faltó hasta ese tope. */
export function calcularMerma(hechos: HechosDeLaMerma, exige: boolean): ResultadoDeMerma {
  const sinMermaPor = motivoSinMerma(hechos, exige);
  if (sinMermaPor) return { tope: 0n, merma: 0n, sinMermaPor };
  const tope = (hechos.vendido * aDiezmilesimas(hechos.porcentaje!)) / 1_000_000n;
  return { tope, merma: hechos.falto < tope ? hechos.falto : tope, sinMermaPor };
}

export interface LineaDeFaltante {
  articuloId: string;
  /** Con signo. */
  cantidad: bigint;
  causa: CausaDeAjuste;
}

const menor = (a: bigint, b: bigint): bigint => (a < b ? a : b);

/**
 * Reparte la merma de cada artículo entre sus líneas de faltante, en orden; a lo sumo una se parte en dos (la merma y
 * lo que queda con su causa).
 */
export function separarMerma<T extends LineaDeFaltante>(
  lineas: readonly T[],
  mermas: ReadonlyMap<string, bigint>,
): T[] {
  const resto = new Map(mermas);
  return lineas.flatMap((linea) => {
    const tomada = menor(resto.get(linea.articuloId) ?? 0n, -linea.cantidad);
    if (tomada <= 0n) return [linea];
    resto.set(linea.articuloId, resto.get(linea.articuloId)! - tomada);
    const merma: T = { ...linea, cantidad: -tomada, causa: CAUSA_DE_MERMA };
    const sobra = linea.cantidad + tomada;
    return sobra === 0n ? [merma] : [merma, { ...linea, cantidad: sobra }];
  });
}

export interface LineaDeMermaGuardada extends LineaDeFaltante {
  id: string;
  loteId: string | null;
}

export interface MermaBajada {
  /** Lo que cambia en líneas que ya existen. */
  cambios: { id: string; cantidad: bigint; causa: CausaDeAjuste }[];
  /** El faltante que sale de una línea de merma que solo bajó en parte. */
  nuevas: { articuloId: string; loteId: string | null; cantidad: bigint }[];
}

/** Deja la merma en lo que hoy se permite y pasa el resto a faltante sin causa que lo exceptúe. Nunca la sube. */
export function bajarMerma(
  lineas: readonly LineaDeMermaGuardada[],
  permitido: ReadonlyMap<string, bigint>,
): MermaBajada {
  const resto = new Map(permitido);
  const resultado: MermaBajada = { cambios: [], nuevas: [] };
  for (const { id, articuloId, loteId, cantidad } of lineas.filter((l) => l.causa === CAUSA_DE_MERMA)) {
    const queda = menor(resto.get(articuloId) ?? 0n, -cantidad);
    resto.set(articuloId, (resto.get(articuloId) ?? 0n) - queda);
    if (queda === -cantidad) continue;
    if (queda === 0n) resultado.cambios.push({ id, cantidad, causa: 'sin_causa_exceptuada' });
    else {
      resultado.cambios.push({ id, cantidad: -queda, causa: CAUSA_DE_MERMA });
      resultado.nuevas.push({ articuloId, loteId, cantidad: cantidad + queda });
    }
  }
  return resultado;
}

/** La merma de cada artículo en las líneas de un ajuste, en positivo. */
export function mermaDeLasLineas(lineas: readonly LineaDeFaltante[]): Map<string, bigint> {
  const total = new Map<string, bigint>();
  for (const { articuloId, cantidad, causa } of lineas) {
    if (causa === CAUSA_DE_MERMA) total.set(articuloId, (total.get(articuloId) ?? 0n) - cantidad);
  }
  return total;
}

export const AVISO_DE_MERMA =
  'Guarde el dictamen de un experto independiente y el conteo firmado. Consulte a su contador.';

export const AVISO_DE_MERMA_DE_CONTROL = 'La merma quedó separada. Guarde el conteo firmado y consulte a su contador.';

export const AVISO_DE_IVA_POR_CONFIRMAR =
  'IVA por confirmar con su contador. El dictamen respalda la merma ante el ISR. Para el IVA de un perecedero, el reglamento pide acta de un auditor de la SAT o acta notarial.';

export const AVISO_DE_MERMA_CON_FACTURA =
  'La merma de un artículo que no es perecedero queda marcada «Requiere factura», aunque haya dictamen.';

/** Los avisos de las líneas de merma de un ajuste, cada uno una sola vez. */
export function avisosDeMerma(
  regimenDeIva: string | null,
  lineas: readonly { perecedero: boolean; conSoporte: boolean }[],
): string[] {
  if (lineas.length === 0) return [];
  if (!REGIMENES_DE_IVA_CON_DEBITO.includes(regimenDeIva ?? 'general')) return [AVISO_DE_MERMA_DE_CONTROL];
  const avisos = lineas.flatMap(({ perecedero, conSoporte }) => {
    if (!perecedero) return [AVISO_DE_MERMA_CON_FACTURA];
    return conSoporte ? [] : [AVISO_DE_IVA_POR_CONFIRMAR];
  });
  return [...new Set([AVISO_DE_MERMA, ...avisos])];
}
