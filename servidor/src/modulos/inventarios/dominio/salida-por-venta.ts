import {
  exigirRenglones,
  SIN_DESTINO,
  textoObligatorio,
  textoOpcional,
  type EscritoComun,
  type OrigenDelDocumento,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

export interface SalidaPorVentaEscrita extends EscritoComun {
  /** El módulo y el documento (la venta, o su línea en una descarga posterior) que ordenan la salida. */
  origen: OrigenDelDocumento;
}

/** Las salidas no llevan costo escrito: lo calcula el método de costeo. */
const sinCosto = (renglon: RenglonDePlan): RenglonDePlan => ({ ...renglon, costoTotal: 0n });

/**
 * Revisa la salida que ordena una venta (§7.1): sale de la bodega de la caja, al costo del método, y queda ligada a su
 * origen con dos columnas (sin `movimiento_de_origen_id`). No lleva destino ni centro de costo: lo propio es la venta.
 * @throws DocumentoInvalido si no hay renglones, alguna cantidad no es positiva o falta el origen.
 */
export function planDeSalidaPorVenta(datos: SalidaPorVentaEscrita): PlanDeDocumento {
  exigirRenglones(datos.renglones);
  return {
    ...SIN_DESTINO,
    clase: 'salida_por_venta',
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    moduloDeOrigen: textoObligatorio(datos.origen.modulo, 'Módulo de origen', 60),
    documentoDeOrigenId: datos.origen.documentoId,
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    renglones: datos.renglones.map(sinCosto),
    avisos: [],
  };
}
