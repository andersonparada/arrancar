import type { RegimenDeIva } from '../regimen-de-la-empresa.js';

export const TIPOS_DE_LIBRO = ['general', 'de_ingresos', 'primario_pecuario'] as const;

/**
 * Cómo se arman las columnas: el general (con débito fiscal), el de ingresos (sin débito: pequeño contribuyente, no
 * afiliado y los derogados) y el de primario y pecuario (ventas locales y exportaciones, para el ICT).
 */
export type TipoDeLibro = (typeof TIPOS_DE_LIBRO)[number];

const TIPO_POR_REGIMEN: Record<RegimenDeIva, TipoDeLibro> = {
  general: 'general',
  pequeno_contribuyente: 'de_ingresos',
  pequeno_contribuyente_electronico: 'de_ingresos',
  contribuyente_agropecuario: 'de_ingresos',
  no_afiliado: 'de_ingresos',
  primario_pecuario: 'primario_pecuario',
};

export const tipoDeLibroDe = (regimen: RegimenDeIva): TipoDeLibro => TIPO_POR_REGIMEN[regimen];

/** Regímenes cuyo PDF es un auxiliar sin folios (VC-P25 c): el libro legal no es el que Arrancar imprime. */
const REGIMENES_AUXILIARES: readonly RegimenDeIva[] = ['primario_pecuario', 'pequeno_contribuyente'];

/** `true` si el PDF del libro es auxiliar: no se emite con folios ni gasta la foliación (VC-P25 c). */
export const esLibroAuxiliar = (regimen: RegimenDeIva): boolean => REGIMENES_AUXILIARES.includes(regimen);

/** La nota que lleva el auxiliar del pequeño contribuyente, igual en compras y en ventas. */
export const NOTA_DEL_LIBRO_UNICO = 'Su libro habilitado es uno solo de compras y ventas.';

/** La nota del auxiliar según el régimen; nula si no lleva. */
export const notaDelAuxiliar = (regimen: RegimenDeIva): string | null =>
  regimen === 'pequeno_contribuyente' ? NOTA_DEL_LIBRO_UNICO : null;

/**
 * El título del PDF según el régimen (§3.4, V-10). En el régimen general la foliación propia es la legal; en primario y
 * pecuario el libro legal es el electrónico de la SAT, y el pequeño contribuyente habilita un solo libro de compras y
 * ventas: ahí el de Arrancar es un auxiliar.
 */
export const TITULO_DEL_LIBRO: Readonly<Record<RegimenDeIva, string>> = {
  general: 'Libro de ventas y servicios prestados',
  pequeno_contribuyente: 'Auxiliar de ventas: el libro habilitado es uno solo de compras y ventas',
  pequeno_contribuyente_electronico: 'Libro de ventas (régimen derogado, histórico)',
  contribuyente_agropecuario: 'Libro de ventas (régimen derogado, histórico)',
  primario_pecuario: 'Auxiliar: el libro legal es el electrónico de la SAT',
  no_afiliado: 'Libro de ingresos (no afiliado al IVA)',
};
