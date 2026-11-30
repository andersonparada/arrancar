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
