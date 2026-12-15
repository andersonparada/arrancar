import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDeRenglon, PropiedadesDeRenglon } from './renglon-de-presupuesto.js';

/** Lo que el renglón tiene además de cantidad y monto, para recrearlo si se borró. */
export type DatosFijosDeRenglon = Pick<
  PropiedadesDeRenglon,
  'rubroId' | 'tipoDeLaborId' | 'articuloId' | 'concepto' | 'mes' | 'unidad' | 'costoUnitario'
>;

/** Lo que una división le quitó a un renglón del presupuesto del origen (el rastro para deshacerla). */
export interface RebajaDePresupuesto {
  renglonId: string;
  /** El renglón que recibió esa parte en el ciclo nuevo; nulo si no se copió. */
  renglonNuevoId: string | null;
  datos: DatosFijosDeRenglon;
  /** Solo en renglones con cantidad y costo unitario. */
  cantidadRebajada: string | null;
  montoRebajadoCentavos: number;
}

/** Una cantidad decimal (hasta 4 decimales) como entero a esa escala. */
export function cantidadAEntero(texto: string): bigint {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(4, '0'));
}

export function cantidadATexto(valor: bigint): string {
  const digitos = valor.toString().padStart(5, '0');
  return `${digitos.slice(0, -4)}.${digitos.slice(-4)}`;
}

/** La cantidad que vale un monto a un costo unitario (6 decimales), a 4 decimales, de mitad hacia arriba. */
function cantidadDeUnMonto(centavos: number, costoUnitario: string): bigint {
  const [enteros = '0', fraccion = ''] = costoUnitario.split('.');
  const costo = BigInt(enteros + fraccion.padEnd(6, '0'));
  if (costo === 0n) return 0n;
  return (BigInt(centavos) * 10n ** 8n * 2n + costo) / (costo * 2n);
}

type RenglonActual = DatosDeRenglon & { montoCentavos: number };

/**
 * Los datos del renglón del origen con lo rebajado devuelto: se suma a lo que tenga hoy, aunque se haya editado. Con
 * cantidad y costo unitario se suma la cantidad (y el monto se recalcula); si no, el monto. Si hoy el renglón tiene
 * cantidad y la rebaja fue de monto, el monto se convierte en cantidad al costo unitario de hoy.
 */
export function datosConLaRebajaDevuelta(actual: RenglonActual, rebaja: RebajaDePresupuesto): DatosDeRenglon {
  const conCantidad = actual.cantidad !== null && actual.costoUnitario !== null;
  if (!conCantidad || actual.costoUnitario === null || actual.cantidad === null)
    return { ...actual, monto: deCentavos(actual.montoCentavos + rebaja.montoRebajadoCentavos) };
  const extra =
    rebaja.cantidadRebajada === null
      ? cantidadDeUnMonto(rebaja.montoRebajadoCentavos, actual.costoUnitario)
      : cantidadAEntero(rebaja.cantidadRebajada);
  return { ...actual, cantidad: cantidadATexto(cantidadAEntero(actual.cantidad) + extra), monto: null };
}

/** El renglón que se borró al dividir, tal como estaba la parte que se le quitó. */
export function datosDeRenglonBorrado(rebaja: RebajaDePresupuesto): DatosDeRenglon {
  const { cantidadRebajada, datos } = rebaja;
  const conCantidad = cantidadRebajada !== null;
  return {
    ...datos,
    cantidad: cantidadRebajada,
    monto: conCantidad ? null : deCentavos(rebaja.montoRebajadoCentavos),
  };
}
