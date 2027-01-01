import { aDiezmilesimas, deDiezmilesimas, enProporcion } from '../cantidades.js';
import { aCentavos, deCentavos } from '../liga-con-factura.js';

/** Una línea de una orden enviada como la necesitan los reportes. */
export interface LineaDeReporte {
  orden: string;
  proveedor: string;
  fecha: string;
  fechaEsperada: string | null;
  moneda: string;
  descripcion: string;
  articuloId: string | null;
  unidadId: string | null;
  unidad: string | null;
  entraABodega: boolean;
  pedida: string;
  recibida: string;
  /** Lo que llegó y no regresó; `recibida` todavía cuenta lo devuelto que no se repone. */
  recibidaNeta: string;
  facturada: string;
  /** Lo que todavía se espera que llegue. */
  pendiente: string;
  /** El total pactado de la línea; nulo con el precio por confirmar. */
  total: string | null;
  /** Cuándo se anotó por primera vez que llegó algo de ella. */
  recibidaDesde: string | null;
}

/** La parte del total pactado que le toca a una cantidad; nula sin precio pactado. */
export function valorDe({ total, pedida }: LineaDeReporte, cantidad: bigint): string | null {
  if (total === null) return null;
  return deCentavos(enProporcion(aCentavos(total), cantidad, aDiezmilesimas(pedida)));
}

/** Lo recibido que ninguna factura ligada cobra todavía, en diezmilésimas. */
export function sinFacturaDe({ recibidaNeta, facturada }: LineaDeReporte): bigint {
  const resto = aDiezmilesimas(recibidaNeta) - aDiezmilesimas(facturada);
  return resto > 0n ? resto : 0n;
}

export const cantidadDe = (diezmilesimas: bigint): string => deDiezmilesimas(diezmilesimas);

export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
