import { DocumentoInvalido } from './errores-de-kardex.js';
import {
  exigirRenglones,
  SIN_DESTINO,
  textoObligatorio,
  textoOpcional,
  type EscritoComun,
  type OrigenDelDocumento,
  type PlanDeDocumento,
} from './plan-de-documento.js';

export interface EntradaDeProduccionEscrita extends EscritoComun {
  /** El módulo y el documento (la cosecha, la orden de producción) que ordenan la entrada. */
  origen: OrigenDelDocumento;
}

/**
 * Revisa lo que entra de una producción (§7.1): el costo lo calcula el módulo de origen y entra **fijo**, por renglón
 * (cero solo mientras el origen aún no tiene costo; un ajuste posterior lo corrige). Queda ligada a su origen.
 * @throws DocumentoInvalido si no hay renglones, una cantidad no es positiva, un costo es negativo o falta el origen.
 */
export function planDeEntradaDeProduccion(datos: EntradaDeProduccionEscrita): PlanDeDocumento {
  exigirRenglones(datos.renglones);
  if (datos.renglones.some((renglon) => renglon.costoTotal < 0n)) {
    throw new DocumentoInvalido('El costo no puede ser negativo.');
  }
  return {
    ...SIN_DESTINO,
    clase: 'entrada_de_produccion',
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    moduloDeOrigen: textoObligatorio(datos.origen.modulo, 'Módulo de origen', 60),
    documentoDeOrigenId: datos.origen.documentoId,
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    renglones: datos.renglones,
    avisos: [],
  };
}
