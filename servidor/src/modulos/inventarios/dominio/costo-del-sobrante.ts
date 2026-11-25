import { CostoManualRequerido } from './costeo/errores.js';
import { aMovimientoDeCosto, type MovimientoDelKardex } from './costeo/movimientos-del-kardex.js';
import { compararEnKardex } from './costeo/orden.js';
import { costoAjustadoDeLaUltimaEntrada, type EntradaParaSobrante } from './costeo/ultima-entrada.js';
import { valorDeSobrante } from './costeo/sobrante.js';
import type { EstadoDePromedio, MetodoDeCosteo, PosicionEnKardex } from './costeo/tipos.js';

/** Un sobrante entra al final de las entradas de su día: va después de todas las que ya están. */
export const posicionDeUnSobrante = (fecha: string): PosicionEnKardex => ({
  fecha,
  secuencia: Number.MAX_SAFE_INTEGER,
  tipo: 'entrada',
});

/** El saldo del artículo en la empresa justo antes de esa posición: el de su movimiento anterior (o cero). */
export function estadoDelArticuloAntesDe(
  movimientos: readonly MovimientoDelKardex[],
  posicion: PosicionEnKardex,
): EstadoDePromedio {
  const anterior = movimientos
    .filter((m) => compararEnKardex(aMovimientoDeCosto(m), posicion) < 0)
    .sort((a, b) => compararEnKardex(aMovimientoDeCosto(a), aMovimientoDeCosto(b)))
    .at(-1);
  return { cantidad: anterior?.saldoCantidad ?? 0n, valor: anterior?.saldoValor ?? 0n };
}

export interface DatosDelCostoDelSobrante {
  metodo: MetodoDeCosteo;
  fecha: string;
  /** Diezmilésimas, en positivo. */
  cantidad: bigint;
  movimientos: readonly MovimientoDelKardex[];
  entradas: readonly EntradaParaSobrante[];
  /** El costo total que escribió quien registró, para cuando no hay ninguna referencia. */
  costoManual: bigint | null;
}

/**
 * El costo en centavos con que entra un sobrante (V-5, §7.4): con promedio y existencia, el promedio vigente; con PEPS
 * o sin existencia, el costo ajustado de la última entrada con costo real. Sin ninguna, el que se escribió a mano.
 * @throws CostoManualRequerido si no hay referencia ni costo escrito.
 */
export function costoDelSobrante(datos: DatosDelCostoDelSobrante): bigint {
  const posicion = posicionDeUnSobrante(datos.fecha);
  const estado = estadoDelArticuloAntesDe(datos.movimientos, posicion);
  const costoDeLaUltimaEntrada = costoAjustadoDeLaUltimaEntrada(datos.entradas, posicion);
  const conPromedio = datos.metodo === 'promedio_ponderado' && estado.cantidad > 0n;
  if (!conPromedio && costoDeLaUltimaEntrada === undefined) {
    if (datos.costoManual === null) throw new CostoManualRequerido();
    return datos.costoManual;
  }
  return valorDeSobrante({ metodo: datos.metodo, cantidad: datos.cantidad, estado, costoDeLaUltimaEntrada });
}
