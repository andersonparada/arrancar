import type { Descuento } from '../../servicios/descuentos.tipos';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';

const AUTORIZADO_POR_USTED = 'Usted autorizó la devolución: la registra otra persona.';
const SIN_DEVOLUCION_AUTORIZADA =
  'Lo retenido de este embargo solo se devuelve cuando una resolución lo ordena y otra persona autoriza la devolución. Regístrela y pídala en «Resoluciones».';

/** Lo que el servidor dice que se puede reintegrar de un embargo, con la explicación si no se puede nada. */
export function reintegroDeEmbargo(
  descuento: Descuento,
  { porReintegrar, autorizadoPorUsted }: Pick<ResumenDeResoluciones, 'porReintegrar' | 'autorizadoPorUsted'>,
): { descuento: Descuento; avisoDeEmbargo: string | null } {
  const nada = Number(porReintegrar) <= 0;
  return {
    descuento: { ...descuento, maximoAReintegrar: porReintegrar },
    avisoDeEmbargo: nada ? (autorizadoPorUsted ? AUTORIZADO_POR_USTED : SIN_DEVOLUCION_AUTORIZADA) : null,
  };
}
