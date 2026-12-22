import type { DescuentoDeCalculo } from '../entrada.js';
import { tomaIndemnizacion, type DatosDeLaOrden } from '../orden-de-embargos.js';
import { repartirDe, type Disponible, type Fuente, type Repartido } from './disponible-del-finiquito.js';

/** Lo que de una orden decide de qué fuentes puede tomar. */
export type OrdenDeLasFuentes = DatosDeLaOrden &
  Pick<DescuentoDeCalculo, 'alcanzaAguinaldoYBono14' | 'alcanzaIndemnizacion'>;

/** Un embargo y lo que retuvo en total. */
export interface RetencionDeEmbargo {
  descuento: OrdenDeLasFuentes & Pick<DescuentoDeCalculo, 'id'>;
  monto: number;
}

/** De qué fuente salió lo que retuvo cada embargo. */
export interface EmbargoPorFuente {
  descuentoId: string;
  porFuente: Repartido;
}

/**
 * Las fuentes de un embargo, primero las que solo él alcanza según su orden (la indemnización con alimentos vigentes que la
 * alcanzan, CT arts. 82 y 97; el aguinaldo y el Bono 14 si la orden los alcanza) y al final lo salarial, que comparte con
 * los anticipos y las deudas (art. 99). Así el embargo no se come lo que solo el patrono puede cobrar de lo salarial.
 */
export function fuentesDelEmbargo(descuento: OrdenDeLasFuentes): Fuente[] {
  const propias: Fuente[] = [];
  if (tomaIndemnizacion(descuento)) propias.push('indemnizacion');
  if (descuento.alcanzaAguinaldoYBono14) propias.push('anual');
  return [...propias, 'salarial'];
}

/** Descuenta cada embargo de sus fuentes, en el orden dado, y devuelve cuánto tomó cada uno de cada fuente. */
export function retenerEmbargosPorFuente(
  disponible: Disponible,
  embargos: readonly RetencionDeEmbargo[],
): EmbargoPorFuente[] {
  return embargos.map(({ descuento, monto }) => ({
    descuentoId: descuento.id,
    porFuente: repartirDe(disponible, monto, fuentesDelEmbargo(descuento)),
  }));
}

/** Lo que los embargos tomaron de lo salarial: es lo único que reduce la capacidad de los voluntarios. */
export const salarialTomado = (embargos: readonly EmbargoPorFuente[]): number =>
  embargos.reduce((suma, { porFuente }) => suma + porFuente.salarial, 0);
