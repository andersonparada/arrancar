import {
  diasSinDepositar,
  TRAMOS_DE_ANTIGUEDAD,
  tramoDeAntiguedad,
  type TramoDeAntiguedad,
} from './deposito-de-efectivo.js';

export interface VentaEnEfectivoDeUnDia {
  fecha: string;
  centavos: number;
}

export interface AntiguedadDelResto {
  porTramo: Record<TramoDeAntiguedad, number>;
  /** Lo que ninguna venta explica, o un resto negativo: no tiene antigüedad. */
  sinTramoCentavos: number;
}

/**
 * La antigüedad **estimada** de lo guardado sin recibo (CXC-DG, apartado 4): se supone que es lo último que se vendió,
 * así que el resto se reparte entre las ventas más nuevas. Lo devuelto al anular (un día en negativo) consume las ventas
 * de los días anteriores más cercanos: la venta anulada no vuelve a contar.
 * @param ventas por día, de la más nueva a la más antigua.
 */
export function repartirElResto(
  restoCentavos: number,
  ventas: readonly VentaEnEfectivoDeUnDia[],
  hoy: string,
): AntiguedadDelResto {
  const porTramo = Object.fromEntries(TRAMOS_DE_ANTIGUEDAD.map((tramo) => [tramo, 0])) as Record<
    TramoDeAntiguedad,
    number
  >;
  let pendiente = restoCentavos;
  let devuelto = 0;
  for (const { fecha, centavos } of ventas) {
    if (pendiente <= 0) break;
    const neto = centavos - devuelto;
    devuelto = Math.max(0, -neto);
    const parte = Math.min(pendiente, Math.max(0, neto));
    porTramo[tramoDeAntiguedad(diasSinDepositar(fecha, hoy))] += parte;
    pendiente -= parte;
  }
  return { porTramo, sinTramoCentavos: pendiente };
}
