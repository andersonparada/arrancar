import { esDeReparto, type MovimientoDelKardex } from './movimientos-del-kardex.js';
import type { ResultadoDeMovimiento } from './tipos.js';

/** Lo que de un costo adicional o rebaja le tocó a una salida de una entrada (CT-INV-b). */
export interface RepartoPorSalida {
  readonly documentoId: string;
  readonly movimientoDeEntradaId: string;
  readonly movimientoDeSalidaId: string;
  /** Centavos, con el signo del reparto. */
  readonly monto: bigint;
}

export const claveDelReparto = (r: { documentoId: string; movimientoDeEntradaId: string }): string =>
  `${r.documentoId}|${r.movimientoDeEntradaId}`;

const clave = (r: RepartoPorSalida): string => `${claveDelReparto(r)}|${r.movimientoDeSalidaId}`;

/** El desglose por salida de los repartos vigentes, tal como lo dejó el recorrido. */
export function repartosPorSalidaDelRecorrido(
  guardados: readonly MovimientoDelKardex[],
  resultados: readonly ResultadoDeMovimiento[],
): RepartoPorSalida[] {
  const porId = new Map(guardados.map((m) => [m.id, m]));
  return resultados.flatMap((r) => {
    const movimiento = porId.get(r.id);
    if (!movimiento || !esDeReparto(movimiento)) return [];
    const reparto = { documentoId: movimiento.documentoId, movimientoDeEntradaId: movimiento.movimientoDeOrigenId! };
    return (r.porSalida ?? []).map((p) => ({ ...reparto, movimientoDeSalidaId: p.salidaId, monto: p.monto }));
  });
}

export interface CambiosPorSalida {
  readonly escribir: RepartoPorSalida[];
  readonly quitar: RepartoPorSalida[];
}

/**
 * Solo lo que cambió respecto de lo guardado. Las filas de un reparto que ya no está vigente (no está en `vigentes`)
 * quedan como historia.
 */
export function cambiosPorSalida(
  anteriores: readonly RepartoPorSalida[],
  nuevos: readonly RepartoPorSalida[],
  vigentes: ReadonlySet<string>,
): CambiosPorSalida {
  const antes = new Map(anteriores.map((r) => [clave(r), r.monto]));
  const ahora = new Set(nuevos.map(clave));
  return {
    escribir: nuevos.filter((r) => antes.get(clave(r)) !== r.monto),
    quitar: anteriores.filter((r) => vigentes.has(claveDelReparto(r)) && !ahora.has(clave(r))),
  };
}

/** Las llaves de los repartos vigentes del artículo. */
export function repartosVigentes(guardados: readonly MovimientoDelKardex[]): Set<string> {
  return new Set(
    guardados
      .filter(esDeReparto)
      .map((m) => claveDelReparto({ documentoId: m.documentoId, movimientoDeEntradaId: m.movimientoDeOrigenId! })),
  );
}
