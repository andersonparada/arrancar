/** Las partidas que calcula el cierre del ejercicio (`CIERRE-ANUAL.md` §5): líneas sin tercero ni centro de costo. */
export interface LineaCalculada {
  cuentaId: string;
  /** Centavos enteros. */
  debe: number;
  haber: number;
}

export interface PartidaCalculada {
  tipo: 'cierre' | 'traslado';
  /** `AAAA-MM-DD`. */
  fecha: string;
  glosa: string;
  lineas: LineaCalculada[];
}

/** La línea de un importe con signo: positivo va al Debe y negativo al Haber. */
export const lineaDe = (cuentaId: string, debeMenosHaber: number): LineaCalculada => ({
  cuentaId,
  debe: Math.max(debeMenosHaber, 0),
  haber: Math.max(-debeMenosHaber, 0),
});

/** La línea que deja en cero un saldo (Debe − Haber). */
export const lineaQueSalda = (cuentaId: string, saldo: number): LineaCalculada => lineaDe(cuentaId, -saldo);

export const conImporte = (lineas: readonly LineaCalculada[]): LineaCalculada[] =>
  lineas.filter(({ debe, haber }) => debe > 0 || haber > 0);
