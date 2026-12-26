/** Lo que la ventana de liberación dice cuando la resolución favorece a otra orden: el dinero pasa a ella. */
import type { TrasladoPosible } from '../../servicios/embargos.tipos';

export const NO_SE_PUEDE_PASAR =
  'Este caso todavía no se puede pasar a otra orden. El dinero sigue retenido; pida instrucciones al juzgado.';

export const trasladosDe = (posibles: readonly TrasladoPosible[], resolucionId: string | null): TrasladoPosible[] =>
  posibles.filter((posible) => posible.resolucionId === resolucionId);

/** El elegido; si ninguno lo está o es de otra resolución, el primero. */
export const trasladoElegido = (
  posibles: readonly TrasladoPosible[],
  ordenDestinoId: string | null,
): TrasladoPosible | undefined => posibles.find((posible) => posible.ordenDestinoId === ordenDestinoId) ?? posibles[0];

export const nombreDelDestino = ({ expediente }: TrasladoPosible): string => `Orden ${expediente ?? 'sin expediente'}`;

export const avisoDeTraslado = ({ expediente }: TrasladoPosible): string =>
  `Este dinero pasará a la orden ${expediente ?? '—'}. Revise que la resolución la favorezca y alcance este período.`;
