import { columnasDeSaldo } from './saldo-corrido.js';

/** Una cuenta del plan, con lo necesario para subir los saldos de las de detalle a sus cuentas padre. */
export interface CuentaDelBalance {
  id: string;
  codigo: string;
  nombre: string;
  padreId: string | null;
  nivel: number;
  esDeDetalle: boolean;
}

/** Lo que movió una cuenta de detalle: su saldo inicial con signo (deudor positivo) y el Debe y el Haber del rango. */
export interface MovimientoDeCuenta {
  cuentaId: string;
  inicialCentavos: number;
  debeCentavos: number;
  haberCentavos: number;
}

export interface FilaDelBalance {
  cuenta: CuentaDelBalance;
  inicialCentavos: number;
  debeCentavos: number;
  haberCentavos: number;
  finalCentavos: number;
}

/** Las dos columnas de saldo sumadas, cada una por separado. */
export interface ColumnasEnCentavos {
  deudorCentavos: number;
  acreedorCentavos: number;
}

export interface TotalesDelBalance {
  inicialCentavos: number;
  debeCentavos: number;
  haberCentavos: number;
  finalCentavos: number;
  /** Suma de la columna deudora y de la acreedora de los saldos iniciales de las cuentas de detalle. */
  saldoInicialEnColumnas: ColumnasEnCentavos;
  /** Ídem con los saldos finales. */
  saldoFinalEnColumnas: ColumnasEnCentavos;
}

export interface BalanceDeComprobacion {
  filas: FilaDelBalance[];
  /** Suma de las cuentas de detalle: así no se cuenta dos veces lo que suben las cuentas padre. */
  totales: TotalesDelBalance;
  /** El Debe iguala al Haber y los saldos iniciales suman cero (por lo tanto, los finales también). */
  cuadra: boolean;
}

const sinMovimiento = (movimiento: MovimientoDeCuenta) =>
  movimiento.inicialCentavos === 0 && movimiento.debeCentavos === 0 && movimiento.haberCentavos === 0;

function sumar(acumulado: Map<string, MovimientoDeCuenta>, cuentaId: string, movimiento: MovimientoDeCuenta) {
  const actual = acumulado.get(cuentaId) ?? { cuentaId, inicialCentavos: 0, debeCentavos: 0, haberCentavos: 0 };
  acumulado.set(cuentaId, {
    cuentaId,
    inicialCentavos: actual.inicialCentavos + movimiento.inicialCentavos,
    debeCentavos: actual.debeCentavos + movimiento.debeCentavos,
    haberCentavos: actual.haberCentavos + movimiento.haberCentavos,
  });
}

/** Cada movimiento se suma a su cuenta y a todas las cuentas de arriba. */
function acumularHaciaArriba(
  cuentas: ReadonlyMap<string, CuentaDelBalance>,
  movimientos: readonly MovimientoDeCuenta[],
): Map<string, MovimientoDeCuenta> {
  const acumulado = new Map<string, MovimientoDeCuenta>();
  for (const movimiento of movimientos) {
    let cuenta = cuentas.get(movimiento.cuentaId);
    while (cuenta) {
      sumar(acumulado, cuenta.id, movimiento);
      cuenta = cuenta.padreId === null ? undefined : cuentas.get(cuenta.padreId);
    }
  }
  return acumulado;
}

function sumarColumnas(saldos: readonly number[]): ColumnasEnCentavos {
  return saldos.reduce<ColumnasEnCentavos>(
    (total, saldo) => {
      const { deudorCentavos, acreedorCentavos } = columnasDeSaldo(saldo);
      return {
        deudorCentavos: total.deudorCentavos + deudorCentavos,
        acreedorCentavos: total.acreedorCentavos + acreedorCentavos,
      };
    },
    { deudorCentavos: 0, acreedorCentavos: 0 },
  );
}

function totalesDe(movimientos: readonly MovimientoDeCuenta[]): TotalesDelBalance {
  const suma = (campo: 'inicialCentavos' | 'debeCentavos' | 'haberCentavos') =>
    movimientos.reduce((total, movimiento) => total + movimiento[campo], 0);
  return {
    inicialCentavos: suma('inicialCentavos'),
    debeCentavos: suma('debeCentavos'),
    haberCentavos: suma('haberCentavos'),
    finalCentavos: suma('inicialCentavos') + suma('debeCentavos') - suma('haberCentavos'),
    saldoInicialEnColumnas: sumarColumnas(movimientos.map((m) => m.inicialCentavos)),
    saldoFinalEnColumnas: sumarColumnas(movimientos.map((m) => m.inicialCentavos + m.debeCentavos - m.haberCentavos)),
  };
}

const porCodigo = (a: FilaDelBalance, b: FilaDelBalance) =>
  a.cuenta.codigo.localeCompare(b.cuenta.codigo, 'es', { numeric: true });

/**
 * Sumas y saldos por cuenta: las cuentas de detalle con movimiento y las de arriba, con lo que suben sus hijas,
 * hasta el nivel pedido (todas si no se pide). El cuadre se calcula con las cuentas de detalle.
 */
export function armarBalanceDeComprobacion(datos: {
  cuentas: readonly CuentaDelBalance[];
  movimientos: readonly MovimientoDeCuenta[];
  nivel?: number;
}): BalanceDeComprobacion {
  const porId = new Map(datos.cuentas.map((cuenta) => [cuenta.id, cuenta]));
  const conMovimiento = datos.movimientos.filter((movimiento) => !sinMovimiento(movimiento));
  const filas = [...acumularHaciaArriba(porId, conMovimiento).values()]
    .flatMap((movimiento) => {
      const cuenta = porId.get(movimiento.cuentaId);
      if (!cuenta || (datos.nivel !== undefined && cuenta.nivel > datos.nivel)) return [];
      const finalCentavos = movimiento.inicialCentavos + movimiento.debeCentavos - movimiento.haberCentavos;
      return [{ cuenta, finalCentavos, ...movimiento }];
    })
    .sort(porCodigo);
  const totales = totalesDe(conMovimiento);
  const cuadra = totales.debeCentavos === totales.haberCentavos && totales.inicialCentavos === 0;
  return { filas, totales, cuadra };
}
