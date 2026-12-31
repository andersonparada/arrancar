import {
  exigirRenglones,
  SIN_DESTINO,
  textoOpcional,
  type DatosPorFacturar,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

export const AVISO_DE_PEDIR_LA_FACTURA = 'Pida la factura de esta entrega.';

export const AVISO_DE_FALTA_EL_PRECIO =
  'Quedó anotado, pero falta el precio de algún producto. Avise a quien lleva los precios: mientras no lo escriba, ' +
  'nada de este vale entra a la bodega ni se le puede dar salida.';

export const AVISO_DE_FOTO_REPETIDA = 'Esta foto ya se usó en otro vale.';

/** Dónde va una entrada: se calcula de su estado, sus movimientos y lo devuelto. */
export type SituacionDeLaEntrada =
  'falta_el_precio' | 'por_facturar' | 'facturada' | 'dada_de_baja' | 'devuelta' | 'anulada';

export function situacionDe(entrada: {
  estado: 'vigente' | 'anulado';
  /** Lo pendiente de cada movimiento, en diezmilésimas; vacío si todavía no entró a la bodega. */
  porFacturar: readonly bigint[];
  /** Si algo está ligado a una factura o dado de baja: dice cómo se terminó lo que ya no está pendiente. */
  ligada?: boolean;
  deBaja?: boolean;
}): SituacionDeLaEntrada {
  if (entrada.estado === 'anulado') return 'anulada';
  if (entrada.porFacturar.length === 0) return 'falta_el_precio';
  if (entrada.porFacturar.some((pendiente) => pendiente > 0n)) return 'por_facturar';
  if (entrada.ligada) return 'facturada';
  return entrada.deBaja ? 'dada_de_baja' : 'devuelta';
}

/** El vale como se guarda y se compara: sin espacios sobrantes; las mayúsculas no lo hacen distinto. */
export function numeroDeValeNormalizado(numero: string | null | undefined): string | null {
  return textoOpcional(numero?.replace(/\s+/g, ' '), 'Número de vale', 60);
}

export interface EntradaPorFacturarEscrita extends DatosPorFacturar {
  fecha: string;
  bodegaId: string;
  recibidoPor: string | null;
  observaciones: string | null;
  /** Con su costo estimado; la cantidad en la unidad base. */
  renglones: readonly RenglonDePlan[];
}

/**
 * «Me llegó»: mercadería de un proveedor que entra sin documento en el Libro de compras.
 * @throws DocumentoInvalido si no hay renglones, una cantidad no es positiva o un texto no cabe.
 */
export function planDeEntradaPorFacturar(datos: EntradaPorFacturarEscrita): PlanDeDocumento {
  exigirRenglones(datos.renglones);
  return {
    ...SIN_DESTINO,
    clase: 'entrada_por_facturar',
    fecha: datos.fecha,
    bodegaId: datos.bodegaId,
    proveedorId: datos.proveedorId,
    cuentaId: datos.cuentaId,
    numeroDeVale: datos.numeroDeVale,
    claveDeIdempotencia: datos.claveDeIdempotencia,
    hashDelContenido: datos.hashDelContenido,
    entregadoA: textoOpcional(datos.recibidoPor, 'Quién lo recibió', 150),
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
    renglones: datos.renglones,
    avisos: [AVISO_DE_PEDIR_LA_FACTURA],
  };
}
