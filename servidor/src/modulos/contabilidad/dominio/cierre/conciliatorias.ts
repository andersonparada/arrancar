/**
 * Por qué el auxiliar y el Mayor cuentan una partida en fechas distintas (§3.3 del diseño): asentada después de la
 * fecha del hecho, su baja asentada después, o anulada después cuando el auxiliar la cuenta hasta ese día.
 */
export type TipoDeConciliatoria = 'asentada_despues' | 'baja_asentada_despues' | 'anulada_despues';

/** Una partida automática que, a una fecha de corte, explica parte de la diferencia entre auxiliares y Mayor. */
export interface Conciliatoria {
  partidaId: string;
  numero: number | null;
  /** Lo que se lee de ella, sin nombres de terceros. */
  descripcion: string;
  tipo: TipoDeConciliatoria;
  /** La fecha del documento (o la de su baja, en la baja asentada después). */
  fechaDelHecho: string;
  /** La fecha contable de la partida. */
  fecha: string;
  /** Solo en la anulada después: el día en que se anuló. */
  fechaDeAnulacion: string | null;
  /** Debe menos Haber de la partida en cada cuenta, en centavos. */
  porCuenta: ReadonlyMap<string, number>;
}

/** Lo que una conciliatoria mueve en una cuenta. */
export interface ConciliatoriaDeCuenta {
  conciliatoria: Conciliatoria;
  centavos: number;
}

export const conciliatoriasDeLaCuenta = (
  conciliatorias: readonly Conciliatoria[],
  cuentaId: string,
): ConciliatoriaDeCuenta[] =>
  conciliatorias.flatMap((conciliatoria) => {
    const centavos = conciliatoria.porCuenta.get(cuentaId) ?? 0;
    return centavos === 0 ? [] : [{ conciliatoria, centavos }];
  });

/** Solo Proveedores de Cuentas por pagar sigue contando una compra anulada hasta el día en que se anuló. */
export const cuentasDeProveedores = (saldos: ReadonlyArray<{ rol: string; cuentaId: string | null }>): string[] => [
  ...new Set(saldos.flatMap(({ rol, cuentaId }) => (rol === 'proveedores' && cuentaId !== null ? [cuentaId] : []))),
];

/** Lo que se pregunta a la base: el corte, las cuentas que se comparan y cuáles de ellas son de Proveedores. */
export interface CorteDeConciliatorias {
  corte: string;
  cuentaIds: readonly string[];
  cuentasDeProveedores: readonly string[];
}

export const corteDeConciliatorias = (
  corte: string,
  saldos: ReadonlyArray<{ rol: string; cuentaId: string | null }>,
): CorteDeConciliatorias => ({
  corte,
  cuentaIds: [...new Set(saldos.flatMap(({ cuentaId }) => (cuentaId === null ? [] : [cuentaId])))],
  cuentasDeProveedores: cuentasDeProveedores(saldos),
});
