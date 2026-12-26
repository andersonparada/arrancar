import type { Partida } from '../partida.js';
import type { CancelacionPlanificada } from './plan-de-hecho.js';

/**
 * El mayor conserva el IVA que ya se presentó: si el documento se declaró y alguna de sus partidas lo acreditó, se
 * reversan todas (también las que «nunca existieron»), aunque su mes siga abierto. Se decide una vez por documento, para
 * no reversar la compra y anular su accesoria (CT-ORI-s, R2).
 */
export function conElIvaDeclarado(
  plan: CancelacionPlanificada,
  vigentes: ReadonlyArray<Pick<Partida, 'lineas'>>,
): CancelacionPlanificada {
  const { ajustes } = plan.cancelacion;
  if (!ajustes?.periodoDeclarado) return plan;
  const acreditado = vigentes.some(({ lineas }) => lineas.some(({ rol }) => rol === 'iva_credito_fiscal'));
  return acreditado ? { ...plan, cancelacion: { forma: 'reversar', ajustes } } : plan;
}
