import type { MovimientoDeCantidad } from './costeo/cantidades-por-clave.js';
import { ordenarKardex, sumaExistencia } from './costeo/orden.js';

/**
 * Lo que de cada clave puede sacar una salida nueva con esa fecha: lo que hay al final del día, menos lo que después
 * llegue a faltar (una salida posterior ya cuenta con ello).
 */
export function disponibleDesde(movimientos: readonly MovimientoDeCantidad[], fecha: string): Map<string, bigint> {
  const saldos = new Map<string, bigint>();
  const disponibles = new Map<string, bigint>();
  for (const m of ordenarKardex(movimientos)) {
    if (m.tipo === 'valor') continue;
    const antes = saldos.get(m.clave) ?? 0n;
    const saldo = sumaExistencia(m.tipo) ? antes + m.cantidad : antes - m.cantidad;
    saldos.set(m.clave, saldo);
    const hasta = disponibles.get(m.clave) ?? 0n;
    disponibles.set(m.clave, m.fecha <= fecha || saldo < hasta ? saldo : hasta);
  }
  return disponibles;
}

/** Un lote (o el artículo sin lotes) con lo que se puede sacar de él, en diezmilésimas. */
export interface LoteDisponible {
  loteId: string | null;
  fechaDeVencimiento: string | null;
  disponible: bigint;
}

export interface TomaDeLote {
  loteId: string | null;
  cantidad: bigint;
}

/** Vence el último día que dice: ese día todavía se puede usar. */
export const sinVencer = (lotes: readonly LoteDisponible[], fecha: string): LoteDisponible[] =>
  lotes.filter((lote) => !lote.fechaDeVencimiento || lote.fechaDeVencimiento >= fecha);

/**
 * Reparte una cantidad entre los lotes en el orden en que vienen (primero el que vence antes) y **resta** lo tomado de
 * cada uno, así el renglón siguiente de la misma venta no vuelve a contar con ello.
 */
export function repartirEntreLotes(cantidad: bigint, lotes: readonly LoteDisponible[]) {
  const tomas: TomaDeLote[] = [];
  let faltante = cantidad;
  for (const lote of lotes) {
    const toma = lote.disponible < faltante ? lote.disponible : faltante;
    if (toma <= 0n) continue;
    lote.disponible -= toma;
    faltante -= toma;
    tomas.push({ loteId: lote.loteId, cantidad: toma });
  }
  return { tomas, faltante };
}

export interface PedidoDeReparto {
  articuloId: string;
  cantidad: bigint;
  grupo: string | null;
}

/**
 * Reparte renglón por renglón. Los seguidos de un mismo grupo van completos o no van: si a uno le falta, se devuelve
 * lo que el grupo había restado a cada lote.
 */
export function repartirPorGrupos(
  pedidos: readonly PedidoDeReparto[],
  disponibles: ReadonlyMap<string, readonly LoteDisponible[]>,
) {
  return seguidosPorGrupo(pedidos).flatMap((delGrupo) => {
    const lotes = delGrupo.flatMap(({ articuloId }) => disponibles.get(articuloId)!);
    const antes = new Map(lotes.map((lote) => [lote, lote.disponible]));
    const repartos = delGrupo.map((p) => repartirEntreLotes(p.cantidad, disponibles.get(p.articuloId)!));
    if (delGrupo[0]!.grupo !== null && repartos.some((reparto) => reparto.faltante > 0n)) {
      for (const [lote, disponible] of antes) lote.disponible = disponible;
    }
    return repartos;
  });
}

function seguidosPorGrupo(pedidos: readonly PedidoDeReparto[]): PedidoDeReparto[][] {
  const grupos: PedidoDeReparto[][] = [];
  for (const pedido of pedidos) {
    const ultimo = grupos.at(-1);
    if (pedido.grupo !== null && ultimo?.[0]!.grupo === pedido.grupo) ultimo.push(pedido);
    else grupos.push([pedido]);
  }
  return grupos;
}
