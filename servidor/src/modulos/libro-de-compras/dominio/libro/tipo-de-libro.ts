import type { RegimenDeIva } from '../datos-fiscales-de-empresa.js';

/** Completo (con crédito fiscal) o simplificado (el IVA es informativo y va al costo). */
export type TipoDeLibro = 'completo' | 'simplificado';

/** Solo el régimen general acredita el IVA de sus compras: lleva el libro completo; los demás, el simplificado. */
export const tipoDeLibroDe = (regimen: RegimenDeIva): TipoDeLibro =>
  regimen === 'general' ? 'completo' : 'simplificado';

/** La nota del PDF auxiliar del pequeño contribuyente (igual que en Libro de ventas). */
export const NOTA_DEL_LIBRO_UNICO = 'Su libro habilitado es uno solo de compras y ventas.';

/**
 * El pequeño contribuyente habilita un solo libro de compras y ventas: el PDF de Arrancar es un auxiliar sin folios
 * (VC-P25 c). Los demás regímenes siguen con su foliación.
 */
export const esLibroAuxiliar = (regimen: RegimenDeIva): boolean => regimen === 'pequeno_contribuyente';
