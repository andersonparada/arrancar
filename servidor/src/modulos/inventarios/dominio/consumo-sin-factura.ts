import { proporcion } from './costeo/escalas.js';
import { aMovimientosDeCosto, type MovimientoDelKardex } from './costeo/movimientos-del-kardex.js';
import { recalcularPorTramos, type TramoDeMetodo } from './costeo/tramos-de-metodo.js';
import { sumarDias } from './fechas.js';

/** Lo de un movimiento de entrada que al corte sigue sin factura: cuánto y por cuánto. */
export interface PendienteAlCorte {
  movimientoId: string;
  articuloId: string;
  /** Diezmilésimas. */
  cantidad: bigint;
  /** Centavos. */
  monto: bigint;
}

/** Dónde está al corte: en bodega y en qué salidas se fue (centavos). */
export interface DondeEsta {
  enBodega: bigint;
  porSalida: { salidaId: string; monto: bigint }[];
  /** Lo que salió sin una salida que señalar; cuenta como consumido. */
  sinSalida: bigint;
}

export interface KardexAlCorte {
  /** Los movimientos vigentes del artículo con fecha hasta el corte. */
  movimientos: readonly MovimientoDelKardex[];
  tramos: readonly TramoDeMetodo[];
  corte: string;
}

const idVirtual = (movimientoId: string): string => `sin-factura:${movimientoId}`;

/** Un costo que «llega» al día siguiente del corte: el motor lo reparte como un flete entre bodega y salidas. */
function repartoVirtual(pendiente: PendienteAlCorte, fecha: string, secuencia: number): MovimientoDelKardex {
  return {
    ...{ id: idVirtual(pendiente.movimientoId), documentoId: idVirtual(pendiente.movimientoId) },
    ...{ articuloId: pendiente.articuloId, bodegaId: null, loteId: null, fecha, secuencia, tipo: 'valor' },
    ...{ cantidad: 0n, costoTotal: pendiente.monto, costoUnitario: 0n, costoDelMetodo: false },
    ...{ saldoCantidad: 0n, saldoValor: 0n, montoAResultados: 0n },
    movimientoDeOrigenId: pendiente.movimientoId,
    parteDeReparto: pendiente.monto,
  };
}

/**
 * Dónde está al corte lo que sigue sin factura, con el mismo motor que reparte un flete: lo que queda de la entrada en
 * existencia y lo que de ella se llevó cada salida. No guarda nada.
 */
export function dondeEsta(
  { movimientos, tramos, corte }: KardexAlCorte,
  pendientes: readonly PendienteAlCorte[],
): Map<string, DondeEsta> {
  const fecha = sumarDias(corte, 1);
  const conMonto = pendientes.filter((p) => p.monto > 0n);
  const virtuales = conMonto.map((p, i) => repartoVirtual(p, fecha, Number.MAX_SAFE_INTEGER - conMonto.length + i));
  const vigentesAlCorte = tramos.filter((tramo, i) => i === 0 || tramo.desde <= corte);
  const { resultados } = recalcularPorTramos(aMovimientosDeCosto([...movimientos, ...virtuales]), vigentesAlCorte);
  const porId = new Map(resultados.map((r) => [r.id, r]));
  return new Map(
    conMonto.map(({ movimientoId }) => {
      const resultado = porId.get(idVirtual(movimientoId))!;
      const porSalida = (resultado.porSalida ?? []).map(({ salidaId, monto }) => ({ salidaId, monto }));
      const conSalida = porSalida.reduce((suma, p) => suma + p.monto, 0n);
      const donde = { enBodega: resultado.costo, porSalida, sinSalida: resultado.aResultados - conSalida };
      return [movimientoId, donde];
    }),
  );
}

export interface Grupos<T> {
  enBodega: T;
  enProceso: T;
  consumido: T;
}

/**
 * La cantidad que corresponde a cada grupo, en proporción a su monto; el último absorbe el redondeo, así que las tres
 * suman la cantidad pendiente.
 */
export function cantidadesPorGrupo(cantidad: bigint, montos: Grupos<bigint>): Grupos<bigint> {
  const total = montos.enBodega + montos.enProceso + montos.consumido;
  if (total === 0n) return { enBodega: cantidad, enProceso: 0n, consumido: 0n };
  const enBodega = proporcion(cantidad, montos.enBodega, total);
  const hastaProceso = proporcion(cantidad, montos.enBodega + montos.enProceso, total);
  return { enBodega, enProceso: hastaProceso - enBodega, consumido: cantidad - hastaProceso };
}
