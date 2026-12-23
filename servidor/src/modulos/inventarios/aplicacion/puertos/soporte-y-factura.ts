import type { CausaDeAjuste } from '../../dominio/ajuste.js';
import type { RazonSinFactura, ResolucionDeFactura } from '../../dominio/factura-del-faltante.js';

/** Una línea de ajuste con lo que se necesita para su soporte y su factura (INV-SF). */
export interface LineaConFactura {
  id: string;
  /** Desde 1, como se escribió. */
  orden: number;
  articuloId: string;
  causa: CausaDeAjuste;
  /** Diezmilésimas, con signo. */
  cantidad: bigint;
  /** Nulo si el ajuste no se ha aprobado o es de antes de que las líneas lo guardaran. */
  movimientoId: string | null;
  conSoporte: boolean | null;
  soporteNumero: string | null;
  soporteFecha: string | null;
  soporteArchivoId: string | null;
  requiereFactura: boolean;
  resolucion: ResolucionDeFactura | null;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  sinFacturaPor: RazonSinFactura | null;
  /** Solo en un error de registro: el soporte que tenía el faltante que corrige, al aprobarlo. */
  origenConSoporte: boolean | null;
}

/** El faltante de un movimiento, con su ajuste. */
export interface FaltanteDeUnMovimiento {
  ajusteId: string;
  linea: LineaConFactura;
}

/** Lo que cuesta hoy lo que sigue faltando de una línea (centavos). */
export interface CostoDeFaltante {
  /** Los errores de registro vigentes devolvieron toda la cantidad. */
  corregidoPorCompleto: boolean;
  /** El costo del movimiento menos lo corregido, sin los repartos. */
  costoQueFalta: bigint;
  /** Fletes y rebajas vigentes repartidos a la salida, con su signo. */
  repartosVigentes: bigint;
}

export const costoPorFacturarDe = (costo: CostoDeFaltante): bigint => costo.costoQueFalta + costo.repartosVigentes;

/** Lo que cambia del soporte de una línea ya aprobada o por aprobar. */
export interface CambioDeSoporte extends Partial<RespuestaDeFactura> {
  soporteNumero: string | null;
  soporteFecha: string | null;
  soporteArchivoId: string | null;
  conSoporte?: boolean;
  soporteCompletadoEl?: string | null;
  requiereFactura?: boolean;
}

/** La respuesta a «Requiere factura»; todo nulo devuelve la línea a «Pendiente». */
export interface RespuestaDeFactura {
  facturaResolucion: ResolucionDeFactura | null;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  sinFacturaPor: RazonSinFactura | null;
  motivoSinFactura: string | null;
  facturaResueltaEn: Date | null;
  facturaResueltaPor: string | null;
}

export const SIN_RESPUESTA: RespuestaDeFactura = {
  facturaResolucion: null,
  serieFel: null,
  numeroFel: null,
  autorizacionFel: null,
  sinFacturaPor: null,
  motivoSinFactura: null,
  facturaResueltaEn: null,
  facturaResueltaPor: null,
};

/**
 * Las escrituras y lecturas del soporte y la factura. Quien escribe toma antes el ajuste (la seguridad por bodega está
 * ahí), y cada cambio filtra por el ajuste además de la línea.
 */
export interface RepositorioDeSoporteYFactura {
  lineas(ajusteId: string): Promise<LineaConFactura[]>;
  /** Las líneas de faltante que crearon esos movimientos (la de un ajuste antiguo sin movimiento no se encuentra). */
  faltantesDeMovimientos(movimientoIds: readonly string[]): Promise<FaltanteDeUnMovimiento[]>;
  /** Por línea de faltante aprobada; quien vaya a escribir lo pide **después** del candado del artículo. */
  costosDeFaltantes(lineaIds: readonly string[]): Promise<Map<string, CostoDeFaltante>>;
  /** @throws RecursoNoEncontrado si la línea no es del ajuste. */
  cambiarSoporte(destino: { ajusteId: string; lineaId: string }, cambio: CambioDeSoporte): Promise<void>;
  /** @throws RecursoNoEncontrado si alguna línea no es del ajuste. */
  responderFactura(
    destino: { ajusteId: string; lineaIds: readonly string[] },
    respuesta: RespuestaDeFactura,
  ): Promise<void>;
  /** Pone la marca «Requiere factura» en el documento del ajuste. */
  marcarDocumento(documentoId: string): Promise<void>;
}

/** La huella de un archivo desligado, para la auditoría. */
export interface HuellaDeArchivo {
  archivoId: string;
  sha256: string | null;
  sha256Recibido: string | null;
}

/** Los archivos de los soportes que se ligan después de subidos y los que dejan de estar ligados. */
export interface ArchivosDeSoporte {
  /**
   * Bloquea el archivo y exige que sea un documento de los ajustes, subido por ese usuario, sin usar y nunca
   * desligado.
   * @throws SoporteNoValido sin decir cuál condición falló.
   */
  reclamar(archivoId: string, usuarioId: string): Promise<void>;
  /** Anota que el archivo respaldó una línea aprobada: ya no se borra ni se vuelve a ligar. */
  desligar(lineaId: string, archivoId: string): Promise<HuellaDeArchivo>;
}
