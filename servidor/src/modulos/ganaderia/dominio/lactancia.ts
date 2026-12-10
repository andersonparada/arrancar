import { CATALOGO_DE_ESPECIES, type Especie } from './especies.js';
import type { Proposito } from './datos-del-animal.js';
import { SecadoInvalido } from './errores-de-reproduccion.js';

export const MOTIVOS_DE_CIERRE_DE_LACTANCIA = ['secado', 'baja', 'otro'] as const;
export type MotivoDeCierreDeLactancia = (typeof MOTIVOS_DE_CIERRE_DE_LACTANCIA)[number];

/** Los propósitos de la hembra que se ordeña: con ellos el parto abre una lactancia. */
const PROPOSITOS_DE_ORDENO: readonly Proposito[] = ['leche', 'doble_proposito'];

/** La lactancia de una hembra: desde el parto hasta el secado (`hasta` nula mientras sigue abierta). */
export interface Lactancia {
  id: string;
  hembraId: string;
  /** El parto que la abrió; nulo en la carga inicial. */
  partoId: string | null;
  desde: string;
  hasta: string | null;
  motivoDeCierre: MotivoDeCierreDeLactancia | null;
}

/** El parto abre una lactancia solo si la especie tiene lactancia que se ordeña y la hembra es de leche o doble propósito. */
export function seAbreLactancia(especie: Especie, proposito: Proposito): boolean {
  return CATALOGO_DE_ESPECIES[especie].ordena && PROPOSITOS_DE_ORDENO.includes(proposito);
}

/**
 * El secado no puede ser anterior al inicio de la lactancia.
 * @throws SecadoInvalido si lo es.
 */
export function exigirSecadoPosteriorAlInicio(lactancia: Pick<Lactancia, 'desde'>, fechaDelSecado: string): void {
  if (fechaDelSecado < lactancia.desde)
    throw new SecadoInvalido(`El secado no puede ser anterior al inicio de la lactancia (${lactancia.desde}).`);
}
