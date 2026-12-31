import type {
  CausaDeDocumento,
  ClaseDeDocumento,
  DestinoDeSalida,
  EstadoDeDocumento,
  EstadoDeTraslado,
  UsoDeLaObra,
} from '../../dominio/documento.js';
import type { DatosPorFacturar } from '../../dominio/plan-de-documento.js';

/** Un documento del kardex tal como se guarda (§5.9). */
export interface DocumentoGuardado extends DatosPorFacturar {
  id: string;
  clase: ClaseDeDocumento;
  numero: number;
  fecha: string;
  /** Nula solo en la rebaja de costo (documento de solo valor). */
  bodegaId: string | null;
  documentoDeCompraId: string | null;
  documentoRelacionadoId: string | null;
  /** Solo en la salida de un traslado: la bodega a la que va y si ya llegó. */
  bodegaDeDestinoId: string | null;
  estadoDeTraslado: EstadoDeTraslado | null;
  causa: CausaDeDocumento | null;
  destino: DestinoDeSalida | null;
  conceptoDeGastoId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
  activoFijoId: string | null;
  /** Solo en la salida a obra de un activo fijo (U-6). */
  usoDeLaObra?: UsoDeLaObra | null;
  entregadoA: string | null;
  soporte: string | null;
  observaciones: string | null;
  requiereFactura: boolean;
  /** La factura que la empresa emitió afuera por una salida especial (INV-P7 a); se anota después. */
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  /** Solo en el documento de un ajuste aprobado. */
  ajusteId: string | null;
  /** Solo en las clases con origen: quién lo ordenó (sin llave: el módulo puede estar apagado). */
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  estado: EstadoDeDocumento;
}

/** Los datos de la factura emitida afuera; los tres o ninguno. */
export interface DatosDeFel {
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
}

export interface AnulacionDeDocumento {
  motivo: string;
  usuarioId: string;
  ahora: Date;
}

/** Lo que cambia en la salida de un traslado al recibirse o al anularse su recepción. */
export interface CambioDeTraslado {
  estadoDeTraslado: EstadoDeTraslado;
  /** La entrada que lo recibió; nula mientras está en tránsito. */
  documentoRelacionadoId: string | null;
}

/** Guarda los documentos del kardex. Nunca se eliminan: se anulan. La RLS limita a las bodegas que el usuario ve. */
export interface RepositorioDeDocumentos {
  agregar(documento: DocumentoGuardado): Promise<void>;
  /** Nulo si no existe o la bodega no es de las que el usuario ve. */
  buscar(id: string): Promise<DocumentoGuardado | null>;
  anular(id: string, anulacion: AnulacionDeDocumento): Promise<void>;
  /** El saldo inicial vigente de la bodega (a lo más uno), si el usuario ve esa bodega. */
  buscarSaldoInicialDeBodega(bodegaId: string): Promise<DocumentoGuardado | null>;
  /**
   * Toma el candado de los documentos de saldo inicial de esas bodegas (ordenadas, hasta que termine la transacción):
   * quien agrega o quita renglones lo toma antes de buscar el documento o decidir anularlo, y así no se pisan.
   */
  bloquearSaldosInicialesDeBodegas(bodegaIds: readonly string[]): Promise<void>;
  /** Pone la salida de un traslado en tránsito o recibida (con la entrada que la recibió). */
  cambiarTraslado(id: string, cambio: CambioDeTraslado): Promise<void>;
  /**
   * El documento **vigente** de esa clase que ordenó ese origen, si existe y el usuario ve su bodega: la orden es
   * idempotente con él (el único parcial de la base impide un segundo).
   */
  buscarPorOrigen(origen: {
    clase: ClaseDeDocumento;
    modulo: string;
    documentoId: string;
  }): Promise<DocumentoGuardado | null>;
  /** Anota o corrige la FEL de una salida especial. */
  ponerFel(id: string, fel: DatosDeFel): Promise<void>;
}
