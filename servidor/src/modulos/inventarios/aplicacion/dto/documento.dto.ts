import type {
  CausaDeDocumento,
  CausaDeEntrada,
  CausaDeSalidaEspecial,
  ClaseDeDocumento,
  DestinoDeSalida,
  EstadoDeDocumento,
  EstadoDeTraslado,
  UsoDeLaObra,
} from '../../dominio/documento.js';

export type EstadoDeDocumentoFiltrado = EstadoDeDocumento;

/** Un renglón de un documento. Sin `costos.ver`, los costos van en `null` (INV-A7). */
export interface RenglonDeDocumentoDto {
  movimientoId: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  /** En la unidad base del artículo, con 4 decimales y en positivo. */
  cantidad: string;
  unidadBaseNombre: string;
  /** Como se escribió, para mostrar el documento igual que el papel. */
  cantidadEscrita: string | null;
  unidadEscritaSimbolo: string | null;
  costoUnitario: string | null;
  costoTotal: string | null;
}

/** Lo que cada lista y ficha de un documento muestra. */
export interface DocumentoDto {
  id: string;
  clase: ClaseDeDocumento;
  numero: number;
  fecha: string;
  /** Nula en la rebaja de costo: es de solo valor y no tiene bodega. */
  bodegaId: string | null;
  bodegaNombre: string | null;
  /** La factura o nota del Libro de compras de la que nace (recepción, devolución, rebaja). */
  documentoDeCompraId: string | null;
  /** El proveedor y el número de esa factura o nota, para distinguir una entrada de otra. */
  compra?: { proveedorNombre: string; numero: string } | null;
  documentoRelacionadoId: string | null;
  /** Solo en la salida de un traslado: a dónde va (nombre aunque el usuario no tenga asignada esa bodega) y si ya llegó. */
  bodegaDeDestinoId: string | null;
  bodegaDeDestinoNombre: string | null;
  estadoDeTraslado: EstadoDeTraslado | null;
  causa: CausaDeDocumento | null;
  destino: DestinoDeSalida | null;
  conceptoDeGastoId: string | null;
  conceptoDeGastoNombre: string | null;
  /** El activo de una salida a obra o a mantenimiento (INV-AF), sin llave: su código lo da Activos fijos. */
  activoFijoId: string | null;
  /** Solo en la salida a obra (U-6): qué clase de costo le llega al activo. */
  usoDeLaObra?: UsoDeLaObra | null;
  localidadId: string | null;
  departamentoId: string | null;
  entregadoA: string | null;
  soporte: string | null;
  observaciones: string | null;
  requiereFactura: boolean;
  /** La FEL de una salida especial, emitida afuera. */
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  /** El ajuste aprobado del que nace (solo clase `ajuste`). */
  ajusteId: string | null;
  /** Solo en las clases que ordena otro módulo (venta): quién y con qué documento. */
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  estado: EstadoDeDocumento;
  motivoDeAnulacion: string | null;
  /** Recomendaciones que no impiden guardar. */
  avisos: string[];
  /** Σ de los costos del documento; nulo sin `costos.ver`. */
  costoTotal: string | null;
  renglones: RenglonDeDocumentoDto[];
}

/** Quién mira: sin `costos.ver` no ve dinero; sin alcance total no ve lo de la empresa entera. */
export interface VistaDelKardex {
  verCostos: boolean;
  veTodasLasBodegas: boolean;
  /** El reporte va a un Excel: lo de otro módulo puede pedir su propio permiso de exportar. */
  paraExportar?: boolean;
}

export interface FiltrosDeDocumentos {
  /** Solo estos documentos, sin el tope de la lista: quien los pide ya sabe cuáles son. */
  ids?: readonly string[];
  clase?: ClaseDeDocumento;
  bodegaId?: string;
  /** Para los traslados: la bodega a la que van (la lista «Por recibir» de quien recibe). */
  bodegaDeDestinoId?: string;
  articuloId?: string;
  /** Los documentos que nacen de una factura o nota del libro de compras (las recepciones de una factura). */
  documentoDeCompraId?: string;
  /** Solo «Me llegó» y su devolución llevan proveedor. */
  proveedorId?: string;
  estado?: EstadoDeDocumento;
  /** Los traslados `en_transito` son la lista «Por recibir» de la bodega de destino. */
  estadoDeTraslado?: EstadoDeTraslado;
  desde?: string;
  hasta?: string;
}

/** Un renglón de la solicitud: la cantidad va como texto en la unidad escrita (la base si no se indica). */
export interface RenglonSolicitado {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: string | null;
  /** Dinero como texto; solo en las entradas. */
  costoTotal: string | null;
  /** La línea del documento de otro módulo que ordena el renglón. */
  lineaDeOrigenId?: string | null;
}

export interface SolicitudDeEntrada {
  fecha: string;
  bodegaId: string;
  causa: CausaDeEntrada;
  soporte: string;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

export interface SolicitudDeSalida {
  fecha: string;
  bodegaId: string;
  destino: DestinoDeSalida;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  /** Solo con `obra_de_activo_fijo` (un activo en construcción) o `mantenimiento_de_activo_fijo` (INV-AF). */
  activoFijoId: string | null;
  /** Solo con `obra_de_activo_fijo` (U-6): material de obra o mercadería para uso propio. */
  usoDeLaObra?: UsoDeLaObra | null;
  entregadoA: string | null;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

/** La FEL que la empresa emitió afuera por una salida especial (INV-P7 a); la autorización es un UUID. */
export interface SolicitudDeFel {
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
}

/** Retiro del dueño, donación o muestra (§6.6): sale sin consumirse ni venderse, con su soporte y, si ya existe, su FEL. */
export interface SolicitudDeSalidaEspecial extends SolicitudDeFel {
  fecha: string;
  bodegaId: string;
  causa: CausaDeSalidaEspecial;
  soporte: string;
  entregadoA: string | null;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

/** Un traslado entre bodegas (§6.7): lo mismo que sale del origen entra al destino, sin costos. */
export interface SolicitudDeTraslado {
  fecha: string;
  bodegaDeOrigenId: string;
  bodegaDeDestinoId: string;
  entregadoA: string | null;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

/** La recepción de un traslado en tránsito; sin fecha se toma la de hoy. */
export interface SolicitudDeRecepcionDeTraslado {
  fecha: string | null;
  observaciones: string | null;
}

export interface SolicitudDeAnulacion {
  motivo: string;
}
