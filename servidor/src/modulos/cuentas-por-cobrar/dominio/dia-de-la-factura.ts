/**
 * Qué día anterior se propone cuando el de la factura no tiene ventas pequeñas sin factura (D1-i). Los días se cuentan
 * desde la fecha de la factura.
 */
import { diasEntre } from './vencimiento.js';

/** Más atrás ya no se pregunta sola: el día se cambia a mano. Tope técnico. */
export const DIAS_PARA_UNA_SUMA_EXACTA = 31;

export interface VentaDeUnDia {
  localidadId: string | null;
  totalCentavos: number;
  /** Bajo el límite de ley. */
  entra: boolean;
  /** No es de un cliente con NIT o CUI. */
  marcada: boolean;
}

export interface FacturaQueBuscaSuDia {
  fecha: string;
  totalCentavos: number;
  localidadId: string | null;
  /** Días antes en que se propone aunque no sume igual. */
  dias: number;
}

/** Las que vendrían marcadas y, si la factura dice su establecimiento, son de él o de cajas sin establecimiento. */
export const ventasDeLaFacturaDe = <V extends VentaDeUnDia>(
  ventas: readonly V[],
  localidadId: string | null,
): readonly V[] =>
  ventas.filter(
    (venta) =>
      venta.entra && venta.marcada && (!localidadId || !venta.localidadId || venta.localidadId === localidadId),
  );

const suma = (ventas: readonly VentaDeUnDia[]): number =>
  ventas.reduce((total, venta) => total + venta.totalCentavos, 0);

/** El día entero o alguno de sus establecimientos suma justo la factura. */
function sumaExacta(ventas: readonly VentaDeUnDia[], totalCentavos: number): boolean {
  const establecimientos = new Set(ventas.map(({ localidadId }) => localidadId));
  const porEstablecimiento = [...establecimientos].map((id) => ventas.filter((venta) => venta.localidadId === id));
  return [ventas, ...porEstablecimiento].some((grupo) => suma(grupo) === totalCentavos);
}

/**
 * El más reciente que sume exacto (hasta 31 días atrás); si ninguno, el más reciente dentro del plazo corto; nulo si no
 * hay qué preguntar.
 */
export function diaDeLaFactura(
  porDia: ReadonlyMap<string, readonly VentaDeUnDia[]>,
  factura: FacturaQueBuscaSuDia,
): string | null {
  const candidatos = [...porDia]
    .map(([dia, ventas]) => ({ dia, ventas: ventasDeLaFacturaDe(ventas, factura.localidadId) }))
    .filter(({ dia, ventas }) => ventas.length > 0 && diasEntre(dia, factura.fecha) <= DIAS_PARA_UNA_SUMA_EXACTA)
    .sort((a, b) => b.dia.localeCompare(a.dia));
  const exacto = candidatos.find(({ ventas }) => sumaExacta(ventas, factura.totalCentavos));
  const cercano = candidatos.find(({ dia }) => diasEntre(dia, factura.fecha) <= factura.dias);
  return (exacto ?? cercano)?.dia ?? null;
}
