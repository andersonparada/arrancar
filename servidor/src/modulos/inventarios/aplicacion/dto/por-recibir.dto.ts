import type { CausaDeDescarteDeCompra } from '../../../core/contratos/libro-de-compras-inventario.contratos.js';

import type { PreguntaDeCausa } from '../../dominio/pregunta-de-causa.js';

/** Una línea de la bandeja «Por recibir»: del libro de compras, con lo recibido y lo que falta. */
export interface LineaPorRecibirDto {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  /** `factura`, `nota_de_credito`…; las notas se aplican con una devolución o una rebaja. */
  tipoDeDocumento: string;
  /** La factura que corrige una nota (del libro). */
  documentoAfectadoId: string | null;
  documento: string;
  fechaEmision: string;
  proveedorId: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  /** Dinero como texto. */
  costo: string;
  /** Lo recibido (factura) o lo que la nota ya rebajó o devolvió (nota de crédito). */
  recibido: string;
  /** Lo descartado como resto que nunca llegó (INV-5f). */
  descartado: string;
  pendiente: string;
  articuloSugeridoId: string | null;
  articuloSugeridoCodigo: string | null;
  articuloSugeridoNombre: string | null;
  /** La línea está marcada como inventario en el libro; una nota de crédito puede no estarlo (descartarla no toca el libro). */
  esInventario: boolean;
  /** El documento es anterior a la fecha de inicio de la empresa: si ya estaba en el saldo inicial, se descarta. */
  anteriorALaFechaDeInicio: boolean;
  /** Si al descartarla se pide la causa, se ofrece la casilla o nada (INV-5d). */
  preguntaDeCausa: PreguntaDeCausa;
  /** De la factura de una nota; nulos si la línea no es de una nota. Sin entradas no se devuelve ni se rebaja. */
  facturaConEntradas: boolean | null;
  facturaConRepartos: boolean | null;
  /** A la factura le queda alguna línea marcada con costo por aplicar. */
  facturaPorRecibir: boolean | null;
  /** La factura está en el saldo inicial: la nota se puede aplicar a esa mercadería (INV-5e). */
  facturaEnSaldos: boolean | null;
}

export interface PorRecibirDto {
  lineas: LineaPorRecibirDto[];
}

export interface FiltrosDePorRecibir {
  /** Primer día del período (`AAAA-MM-01`) del documento, desde. */
  desde?: string;
  hasta?: string;
  /** Último día (`AAAA-MM-DD`) de la fecha de emisión: lo que ya estaba emitido a esa fecha, sin importar su período. */
  emitidasHasta?: string;
  proveedorId?: string;
  conceptoId?: string;
  /** Ver también las notas sin marca de inventario de facturas del sistema anterior (INV-5e). */
  notasSinMarca?: boolean;
}

export interface DescarteDto {
  lineaId: string;
  /** La causa que quedó. */
  causa: CausaDeDescarteDeCompra | null;
  avisos: string[];
}

export interface DevolucionALaBandejaDto {
  lineaId: string;
  avisos: string[];
}

/** Un renglón de la recepción: la línea del libro, lo que entra y su costo (el monto de la línea que le toca). */
export interface RenglonDeRecepcionSolicitado {
  lineaId: string;
  articuloId: string;
  loteId: string | null;
  /** Para crear el lote al recibir; excluyente con `loteId`. */
  loteNuevo: { codigo: string; fechaDeVencimiento: string | null; fechaDeFabricacion: string | null } | null;
  cantidad: string;
  unidadId: string | null;
  /** Dinero como texto: la parte del costo de la línea que se recibe. */
  monto: string;
}

export interface SolicitudDeRecepcion {
  fecha: string;
  bodegaId: string;
  /** Confirma que no es la entrega que ya se anotó sin factura. */
  motivoDeOtraEntrega?: string;
  observaciones: string | null;
  renglones: RenglonDeRecepcionSolicitado[];
}

export interface SolicitudDeDevolucion {
  fecha: string;
  /** La línea de la nota de crédito que respalda la devolución. */
  lineaId: string;
  observaciones: string | null;
  /** Dinero como texto: lo que la nota cubre de lo devuelto; solo con saldo inicial. */
  montoDeLaNota?: string | null;
  renglones: Array<{ movimientoDeEntradaId: string; cantidad: string; unidadId: string | null }>;
}

export interface SolicitudDeRebaja {
  fecha: string;
  /** La línea de la nota de crédito que rebaja el costo. */
  lineaId: string;
  /** Dinero como texto, positivo. */
  monto: string;
  base: 'valor' | 'cantidad';
  observaciones: string | null;
  /** Qué rebaja la nota; sin él se deduce si solo puede ser una cosa. */
  sobre?: SobreDeLaNota | null;
}

/** A qué se le aplica una rebaja de la nota (INV-5e). */
export type SobreDeLaNota =
  | { tipo: 'recepciones' }
  | { tipo: 'saldos_iniciales'; movimientoIds: string[] }
  | { tipo: 'costo_adicional'; lineaId: string };
