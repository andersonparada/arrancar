/** Los libros que se imprimen con folios (C. Com. arts. 373 a 377); el Mayor es el auxiliar del Diario. */
export const LIBROS = ['diario', 'mayor', 'inventarios', 'estados_financieros'] as const;
export type Libro = (typeof LIBROS)[number];

export const MODOS_DE_IMPRESION = ['detallado', 'resumido'] as const;
export type ModoDeImpresion = (typeof MODOS_DE_IMPRESION)[number];

/** Los nombres legales de los libros (V-6). */
export const NOMBRE_LEGAL_DEL_LIBRO: Readonly<Record<Libro, string>> = {
  diario: 'Libro Diario',
  mayor: 'Libro Mayor',
  inventarios: 'Libro de Inventarios',
  estados_financieros: 'Libro de Estados Financieros',
};

/** Los libros que firman el representante legal y el contador (art. 374). */
export const LIBROS_CON_FIRMA: readonly Libro[] = ['inventarios', 'estados_financieros'];

/** Los libros con un balance de apertura que no puede firmarse si la puente no está en cero (P-4). */
export const LIBROS_CON_PUENTE_EN_CERO: readonly Libro[] = ['inventarios', 'estados_financieros'];

/**
 * Los libros de saldos acumulados: cada impresión cubre desde el inicio del ejercicio, así que pueden repetir meses de una
 * impresión vigente (semestral y luego anual) y no se exige orden cronológico entre ellas. Decisión del programador,
 * pendiente de validar con el contador.
 */
export const LIBROS_ACUMULADOS: readonly Libro[] = ['estados_financieros'];

/** Lo que escribe el usuario al imprimir: el libro, el ejercicio, los meses (1 a 13) y el modo. */
export interface SolicitudDeLibro {
  libro: Libro;
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  modo: ModoDeImpresion;
}
