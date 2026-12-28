import type { Descuento } from '../../servicios/descuentos.tipos';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { DEVOLUCION_POR_AUTORIZAR, RETENIDO_POR_OTRA_ORDEN, devolucionPedida } from '../embargos/avisos-de-la-orden';

const AUTORIZADO_POR_USTED = 'Usted autorizó la devolución: la registra otra persona.';
const SIN_DEVOLUCION_AUTORIZADA =
  'No hay ninguna devolución autorizada. Pídala en «Resoluciones» (lo que manda el juzgado, o lo retenido de más) y otra persona la autoriza.';

const DEVOLUCION_YA_REGISTRADA =
  'La devolución ya se registró: no queda nada por devolver. Si el juzgado manda devolver más, pídalo en «Resoluciones».';

type Resumen = Pick<
  ResumenDeResoluciones,
  'porReintegrar' | 'autorizadoPorUsted' | 'retenidoPorOtraOrden' | 'pendientes' | 'trabajaAqui'
>;

/** Por qué hoy no se puede reintegrar nada, con la salida de cada caso. */
function porQueNada(resumen: Resumen, yaSeRegistro: boolean): string {
  if (resumen.autorizadoPorUsted) return AUTORIZADO_POR_USTED;
  if (devolucionPedida(resumen) || resumen.pendientes.some(({ tipo }) => tipo === 'devolver_de_mas')) {
    return DEVOLUCION_POR_AUTORIZAR;
  }
  if (resumen.retenidoPorOtraOrden) return RETENIDO_POR_OTRA_ORDEN;
  return yaSeRegistro ? DEVOLUCION_YA_REGISTRADA : SIN_DEVOLUCION_AUTORIZADA;
}

/** Lo que el servidor dice que se puede reintegrar de un embargo, con la explicación si no se puede nada. */
export function reintegroDeEmbargo(
  descuento: Descuento,
  resumen: Resumen,
  yaSeRegistro = false,
): { descuento: Descuento; avisoDeEmbargo: string | null; seLePagaAparte: boolean } {
  return {
    seLePagaAparte: resumen.trabajaAqui === false && descuento.seDevuelveConElFiniquito !== true,
    descuento: { ...descuento, maximoAReintegrar: resumen.porReintegrar },
    avisoDeEmbargo: Number(resumen.porReintegrar) <= 0 ? porQueNada(resumen, yaSeRegistro) : null,
  };
}
