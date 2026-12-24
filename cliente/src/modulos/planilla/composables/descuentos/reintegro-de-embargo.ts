import type { Descuento } from '../../servicios/descuentos.tipos';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { DEVOLUCION_POR_AUTORIZAR, RETENIDO_POR_OTRA_ORDEN, devolucionPedida } from '../embargos/avisos-de-la-orden';

const AUTORIZADO_POR_USTED = 'Usted autorizó la devolución: la registra otra persona.';
const SIN_DEVOLUCION_AUTORIZADA =
  'Lo retenido de este embargo solo se devuelve cuando una resolución lo ordena y otra persona autoriza la devolución. Regístrela y pídala en «Resoluciones».';

type Resumen = Pick<
  ResumenDeResoluciones,
  'porReintegrar' | 'autorizadoPorUsted' | 'retenidoPorOtraOrden' | 'pendientes'
>;

/** Por qué hoy no se puede reintegrar nada, con la salida de cada caso. */
function porQueNada(resumen: Resumen): string {
  if (resumen.autorizadoPorUsted) return AUTORIZADO_POR_USTED;
  if (devolucionPedida(resumen)) return DEVOLUCION_POR_AUTORIZAR;
  return resumen.retenidoPorOtraOrden ? RETENIDO_POR_OTRA_ORDEN : SIN_DEVOLUCION_AUTORIZADA;
}

/** Lo que el servidor dice que se puede reintegrar de un embargo, con la explicación si no se puede nada. */
export function reintegroDeEmbargo(
  descuento: Descuento,
  resumen: Resumen,
): { descuento: Descuento; avisoDeEmbargo: string | null } {
  return {
    descuento: { ...descuento, maximoAReintegrar: resumen.porReintegrar },
    avisoDeEmbargo: Number(resumen.porReintegrar) <= 0 ? porQueNada(resumen) : null,
  };
}
