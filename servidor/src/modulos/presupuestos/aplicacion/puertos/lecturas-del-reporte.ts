import type {
  CuentaDeResultados,
  GastoSinContabilizar,
  MovimientoContable,
  MovimientoDeCompra,
  MovimientoDeSiembra,
  RenglonDelReporte,
  RubroDelReporte,
} from '../../dominio/contra-real/entrada.js';

/** Los días que abarca el presupuesto: desde el primero, hasta antes del último. */
export interface RangoDelReporte {
  desde: string;
  antesDe: string;
}

/** Lecturas sin candado: un reporte no detiene a quien está escribiendo. */
export interface LecturaDelPlan {
  /** Todos, con sus cuentas y conceptos, en su orden. */
  rubros(): Promise<RubroDelReporte[]>;
  renglones(presupuestoId: string): Promise<RenglonDelReporte[]>;
  /** El presupuesto principal que cubre ese mes (`AAAA-MM-01`), o `null`. */
  principalDel(mes: string): Promise<string | null>;
}

/** Lo que dice Contabilidad. */
export interface LecturaContable {
  cuentas(): Promise<CuentaDeResultados[]>;
  /** Solo partidas contabilizadas de cuentas de resultados, sin la de cierre ni la apertura del 1 de enero. */
  movimientos(rango: RangoDelReporte): Promise<MovimientoContable[]>;
  sinContabilizar(rango: RangoDelReporte): Promise<GastoSinContabilizar[]>;
  siembras(rango: RangoDelReporte): Promise<MovimientoDeSiembra[]>;
}

/** Lo que dice el Libro de compras, al costo (sin el IVA que da crédito). */
export interface LecturaDeCompras {
  movimientos(rango: RangoDelReporte): Promise<MovimientoDeCompra[]>;
}
