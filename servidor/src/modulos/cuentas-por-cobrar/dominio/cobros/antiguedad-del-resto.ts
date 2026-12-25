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
 * así que el resto se reparte entre las ventas más nuevas.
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
  for (const { fecha, centavos } of ventas) {
    if (pendiente <= 0) break;
    const parte = Math.min(pendiente, centavos);
    porTramo[tramoDeAntiguedad(diasSinDepositar(fecha, hoy))] += parte;
    pendiente -= parte;
  }
  return { porTramo, sinTramoCentavos: pendiente };
}
