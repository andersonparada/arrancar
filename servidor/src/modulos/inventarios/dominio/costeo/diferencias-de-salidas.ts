import { claveDelReparto, type RepartoPorSalida } from './repartos-por-salida.js';
import { esDeReparto, esDevolucion, esDevolucionDeVenta, type MovimientoDelKardex } from './movimientos-del-kardex.js';
import type { ResultadoDeMovimiento } from './tipos.js';

/** Un movimiento anterior cuyo costo cambió, para el evento `inventarios.costo_recalculado`. */
export interface DiferenciaDeSalida {
  movimientoId: string;
  documentoId: string;
  fecha: string;
  diferenciaCentavos: number;
  /** El cambio del valor sin existencia que sale además del costo (devolución a proveedor). */
  residuoCentavos: number;
  /** Una salida costeada por el método: la que cuenta en el rastro y la que puede ser de obra. */
  delMetodo: boolean;
  /** Solo en una devolución de venta: la salida que devuelve. */
  salidaDevueltaId: string | null;
}

const esSalidaDelMetodo = (m: MovimientoDelKardex): boolean => m.tipo === 'salida' && m.costoDelMetodo;

/** Salidas del método, devoluciones a proveedor y devoluciones de venta: sin ellas el inventario no cuadraría. */
const cambiaDeCosto = (m: MovimientoDelKardex): boolean =>
  esSalidaDelMetodo(m) || esDevolucion(m) || esDevolucionDeVenta(m);

function diferenciaDe(m: MovimientoDelKardex, r: ResultadoDeMovimiento): DiferenciaDeSalida {
  const esEntrada = m.tipo === 'entrada';
  const antes = esEntrada ? m.costoTotal : -m.costoTotal;
  return {
    movimientoId: m.id,
    documentoId: m.documentoId,
    fecha: m.fecha,
    diferenciaCentavos: Number(r.costo - antes),
    residuoCentavos: esEntrada ? 0 : Number(r.aResultados - m.montoAResultados),
    delMetodo: esSalidaDelMetodo(m),
    salidaDevueltaId: esDevolucionDeVenta(m) ? m.movimientoDeOrigenId! : null,
  };
}

/**
 * Los movimientos ya registrados cuyo costo cambió al recalcular. Los del documento que causa el recálculo (`nuevos`)
 * no cuentan: su costo se calcula por primera vez.
 */
export function diferenciasDeSalidas(
  guardados: readonly MovimientoDelKardex[],
  resultados: readonly ResultadoDeMovimiento[],
  nuevos: ReadonlySet<string>,
): DiferenciaDeSalida[] {
  const porId = new Map(guardados.filter((m) => !nuevos.has(m.id) && cambiaDeCosto(m)).map((m) => [m.id, m]));
  return resultados.flatMap((r) => {
    const movimiento = porId.get(r.id);
    const diferencia = movimiento ? diferenciaDe(movimiento, r) : null;
    return diferencia && (diferencia.diferenciaCentavos || diferencia.residuoCentavos) ? [diferencia] : [];
  });
}

/** Un reparto ya registrado cuyo absorbido, a resultados o desglose cambió. */
export interface DiferenciaDeRepartoGuardado {
  movimientoId: string;
  documentoId: string;
  fecha: string;
  movimientoDeEntradaId: string;
  diferenciaAbsorbidoCentavos: number;
  diferenciaAResultadosCentavos: number;
  porSalida: { salidaId: string; monto: number }[];
  sinSalidaCentavos: number;
}

export interface DesglosePorSalida {
  anteriores: readonly RepartoPorSalida[];
  actuales: readonly RepartoPorSalida[];
}

const suma = (filas: readonly RepartoPorSalida[]): bigint => filas.reduce((total, f) => total + f.monto, 0n);

function porDiferencia(anteriores: readonly RepartoPorSalida[], actuales: readonly RepartoPorSalida[]) {
  const montos = new Map(actuales.map((f) => [f.movimientoDeSalidaId, f.monto]));
  for (const f of anteriores) {
    montos.set(f.movimientoDeSalidaId, (montos.get(f.movimientoDeSalidaId) ?? 0n) - f.monto);
  }
  return [...montos].flatMap(([salidaId, monto]) => (monto === 0n ? [] : [{ salidaId, monto: Number(monto) }]));
}

interface Cambio {
  movimiento: MovimientoDelKardex;
  resultado: ResultadoDeMovimiento;
}

/** La diferencia de cada salida de un reparto y lo que no tiene salida. */
function desgloseDe({ movimiento, resultado }: Cambio, desglose: DesglosePorSalida) {
  const llave = claveDelReparto({
    documentoId: movimiento.documentoId,
    movimientoDeEntradaId: movimiento.movimientoDeOrigenId!,
  });
  const del = (filas: readonly RepartoPorSalida[]) => filas.filter((f) => claveDelReparto(f) === llave);
  const antes = del(desglose.anteriores);
  const ahora = del(desglose.actuales);
  const sinDesglose = antes.length === 0 && movimiento.montoAResultados !== 0n;
  const aResultados = resultado.aResultados - movimiento.montoAResultados;
  const sinSalida = sinDesglose ? aResultados : aResultados - (suma(ahora) - suma(antes));
  return { porSalida: sinDesglose ? [] : porDiferencia(antes, ahora), sinSalida, aResultados };
}

/**
 * La diferencia de un reparto, con la de cada salida. Un reparto registrado antes de guardar su desglose no sabe a qué
 * salidas fue: su primera diferencia va sin salida.
 */
function diferenciaDelReparto(cambio: Cambio, desglose: DesglosePorSalida): DiferenciaDeRepartoGuardado | null {
  const { movimiento, resultado } = cambio;
  const { porSalida, sinSalida, aResultados } = desgloseDe(cambio, desglose);
  const absorbido = resultado.costo - movimiento.costoTotal;
  if (absorbido === 0n && aResultados === 0n && porSalida.length === 0) return null;
  return {
    movimientoId: movimiento.id,
    documentoId: movimiento.documentoId,
    fecha: movimiento.fecha,
    movimientoDeEntradaId: movimiento.movimientoDeOrigenId!,
    diferenciaAbsorbidoCentavos: Number(absorbido),
    diferenciaAResultadosCentavos: Number(aResultados),
    porSalida,
    sinSalidaCentavos: Number(sinSalida),
  };
}

/**
 * Los repartos (costos adicionales y rebajas) ya registrados que cambiaron al recalcular (V-2). Los del documento que
 * causa el recálculo (`nuevos`) no cuentan: se calculan por primera vez.
 */
export function diferenciasDeRepartos(
  guardados: readonly MovimientoDelKardex[],
  resultados: readonly ResultadoDeMovimiento[],
  datos: { nuevos: ReadonlySet<string>; desglose: DesglosePorSalida },
): DiferenciaDeRepartoGuardado[] {
  const porId = new Map(guardados.filter((m) => !datos.nuevos.has(m.id) && esDeReparto(m)).map((m) => [m.id, m]));
  return resultados.flatMap((resultado) => {
    const movimiento = porId.get(resultado.id);
    return movimiento ? (diferenciaDelReparto({ movimiento, resultado }, datos.desglose) ?? []) : [];
  });
}
