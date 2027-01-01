import type { RetencionDeDocumento } from '../../servicios/documentos.api';
import { respuestaDelDinero, respuestaDePago } from '../pagos/edicion-de-pago';
import type { EdicionDeDocumento } from './edicion-de-documento';
import { familiaDelCodigo } from './tipos-de-documento-sat';

/** Lo contestado del pago, solo con el destino propio: la nota de crédito pregunta por el dinero, lo demás si se pagó. */
export function pagoDelCuerpo(edicion: EdicionDeDocumento, retenciones: RetencionDeDocumento[]) {
  if (edicion.destino !== 'libro-de-compras') return {};
  if (familiaDelCodigo(edicion.tipoDte) === 'nota_de_credito') {
    const dinero = respuestaDelDinero(edicion.dinero);
    return dinero ? { dinero } : {};
  }
  const pago = respuestaDePago(
    edicion.pago,
    retenciones.map(({ impuesto }) => impuesto),
  );
  return pago ? { pago } : {};
}
