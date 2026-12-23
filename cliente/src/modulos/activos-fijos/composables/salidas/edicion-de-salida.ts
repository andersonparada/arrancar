import type { CausaDeDescarte, ConceptoOfrecido, DatosDeSalida } from '../../servicios/bandeja.api';

/** Lo que una salida de la puente (descarte o completar) pide y conviene proponer. */
export interface PedidoDeSalida {
  pideCausa: boolean;
  causaPropuesta: CausaDeDescarte | null;
  pideConcepto: boolean;
  conceptoPropuestoId: string | null;
  conceptos: readonly ConceptoOfrecido[];
}

export interface EdicionDeSalida {
  causa: CausaDeDescarte | null;
  conceptoDeGastoId: string | null;
}

/** El formulario con lo que propone el servidor; un concepto propuesto que ya no se ofrece queda vacío. */
export function edicionDeSalida(pedido: PedidoDeSalida): EdicionDeSalida {
  const ofrecido = pedido.conceptos.some(({ id }) => id === pedido.conceptoPropuestoId);
  return {
    causa: pedido.pideCausa ? pedido.causaPropuesta : null,
    conceptoDeGastoId: ofrecido ? pedido.conceptoPropuestoId : null,
  };
}

/** Con «ya está en los saldos iniciales» el costo no va al gasto: no se pide concepto. */
export const muestraConcepto = (pedido: PedidoDeSalida, edicion: EdicionDeSalida): boolean =>
  pedido.pideConcepto && edicion.causa !== 'saldos_iniciales';

/** Lo que falta antes de mandar, por campo; el servidor revisa igual. */
export function erroresDeSalida(pedido: PedidoDeSalida, edicion: EdicionDeSalida): Record<string, string> {
  const errores: Record<string, string> = {};
  if (pedido.pideCausa && !edicion.causa) errores.causa = 'Elija si ya está en los saldos iniciales o es un gasto.';
  if (muestraConcepto(pedido, edicion) && !edicion.conceptoDeGastoId)
    errores.conceptoDeGastoId = 'Elija a qué concepto de gasto va.';
  return errores;
}

/** Solo lo que aplica: la causa si se pidió y el concepto si el costo va al gasto. */
export function datosDeSalida(pedido: PedidoDeSalida, edicion: EdicionDeSalida): DatosDeSalida {
  const concepto = muestraConcepto(pedido, edicion) ? edicion.conceptoDeGastoId : null;
  return {
    ...(pedido.pideCausa && edicion.causa ? { causa: edicion.causa } : {}),
    ...(concepto ? { conceptoDeGastoId: concepto } : {}),
  };
}
