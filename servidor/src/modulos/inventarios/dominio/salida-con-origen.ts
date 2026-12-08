import type { ClaseDeDocumento } from './documento.js';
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

export interface SalidaConOrigenEscrita extends EscritoComun {
  /** El módulo y el documento (la venta, la aplicación de un insumo…) que ordenan la salida. */
  origen: OrigenDelDocumento;
}

/** Las salidas no llevan costo escrito: lo calcula el método de costeo. */
const sinCosto = (renglon: RenglonDePlan): RenglonDePlan => ({ ...renglon, costoTotal: 0n });

/**
 * Revisa una salida que ordena otro módulo: sale de su bodega al costo del método y queda ligada a su origen con dos
 * columnas (sin `movimiento_de_origen_id`). No lleva destino ni centro de costo: lo propio es lo que la ordena.
 * @throws DocumentoInvalido si no hay renglones, alguna cantidad no es positiva o falta el origen.
 */
export function planDeSalidaConOrigen(clase: ClaseDeDocumento, datos: SalidaConOrigenEscrita): PlanDeDocumento {
  exigirRenglones(datos.renglones);
  return {
    ...SIN_DESTINO,
    clase,
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    moduloDeOrigen: textoObligatorio(datos.origen.modulo, 'Módulo de origen', 60),
    documentoDeOrigenId: datos.origen.documentoId,
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    renglones: datos.renglones.map(sinCosto),
    avisos: [],
  };
}
