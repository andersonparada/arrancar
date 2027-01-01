import { REGIMENES_DE_IVA_CON_DEBITO } from './regla-de-iva.js';

/**
 * Sin dictamen de un experto solo separa la merma quien no tiene débito de IVA ni paga ISR sobre utilidades (INV-MERMA,
 * A2). Sin datos fiscales se asume el régimen general.
 */
export function exigeDictamen(regimenDeIva: string | null, regimenDeIsr: string | null): boolean {
  return REGIMENES_DE_IVA_CON_DEBITO.includes(regimenDeIva ?? 'general') || regimenDeIsr === 'utilidades';
}
