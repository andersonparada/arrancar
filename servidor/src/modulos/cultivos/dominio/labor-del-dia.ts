import type { LugarDeLabor } from '../../core/contratos/cultivos.contratos.js';
import { lugarNoAdmitido } from './errores-de-labores-del-dia.js';

/** Lo más que cabe en el texto del lugar de una tarjeta del día. */
const MAXIMO_DEL_TEXTO = 120;

export const textoDelLugar = (siembra: string, parcela?: string): string =>
  (parcela ? `${siembra}, ${parcela}` : siembra).slice(0, MAXIMO_DEL_TEXTO).trim();

/** Jornales de la labor: la suma exacta de las partes (en diezmilésimas), redondeada una sola vez. */
export const jornalesDe = (partes: readonly string[]): string => {
  const suma = partes.reduce((total, parte) => total + Math.round(Number(parte) * 10_000), 0);
  return (Math.round(suma / 100) / 100).toFixed(2);
};

/** `null` si nadie tiene unidades. */
export const unidadesDe = (unidades: readonly (string | null)[]): string | null => {
  const escritas = unidades.filter((u): u is string => u !== null);
  if (escritas.length === 0) return null;
  return (escritas.reduce((total, u) => total + Math.round(Number(u) * 100), 0) / 100).toFixed(2);
};

export interface LugarAdmitido {
  parcelaId: string | null;
  areaM2: string | null;
}

/**
 * Por ahora una labor es de toda la siembra o de un solo lote suyo; las zonas y los varios lugares llegan con los centros
 * de costo.
 * @throws LaborDelDiaRechazada
 */
export function lugarDe(lugares: readonly LugarDeLabor[], parcelas: readonly { parcelaId: string }[]): LugarAdmitido {
  const [lugar, ...otros] = lugares;
  if (!lugar) return { parcelaId: null, areaM2: null };
  if (otros.length > 0 || lugar.tipo !== 'parcela') throw lugarNoAdmitido('Por ahora se elige un solo lote.');
  if (!parcelas.some((p) => p.parcelaId === lugar.id)) throw lugarNoAdmitido('Ese lote no es de la siembra.');
  if (lugar.areaM2 !== null && Number(lugar.areaM2) <= 0) throw lugarNoAdmitido('El área es mayor que cero.');
  return { parcelaId: lugar.id, areaM2: lugar.areaM2 };
}

/** «2026-4», o solo «4» si la empresa no numera por año. */
export const numeroDeLabor = (anio: number, numero: number): string => (anio === 0 ? `${numero}` : `${anio}-${numero}`);
