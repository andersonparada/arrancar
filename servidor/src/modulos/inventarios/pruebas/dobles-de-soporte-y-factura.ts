import type {
  ArchivosDeSoporte,
  CambioDeSoporte,
  CostoDeFaltante,
  HuellaDeArchivo,
  LineaConFactura,
  RepositorioDeSoporteYFactura,
  RespuestaDeFactura,
} from '../aplicacion/puertos/soporte-y-factura.js';
import { SoporteNoValido } from '../aplicacion/errores-de-soporte-y-factura.js';
import { costosEnMemoria } from './costos-de-faltantes-en-memoria.js';
import type { AjustesEnMemoria } from './dobles-de-ajustes.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

/** El soporte y la factura sobre los ajustes en memoria. */
export class SoporteYFacturaEnMemoria implements RepositorioDeSoporteYFactura {
  /** Fletes y rebajas vigentes por movimiento de salida, en centavos. */
  readonly repartos = new Map<string, bigint>();
  readonly documentosMarcados: string[] = [];

  constructor(
    private readonly ajustes: AjustesEnMemoria,
    private readonly kardex: KardexEnMemoria,
  ) {}

  private todas() {
    return [...this.ajustes.guardados.values()].flatMap((ajuste) => ajuste.lineas);
  }

  async lineas(ajusteId: string): Promise<LineaConFactura[]> {
    return this.ajustes.guardados.get(ajusteId)!.lineas.map((linea) => this.ajustes.lineaConFactura(linea));
  }

  costosDeFaltantes(lineaIds: readonly string[]): Promise<Map<string, CostoDeFaltante>> {
    const lineas = this.todas()
      .filter((linea) => lineaIds.includes(linea.id))
      .map((linea) => this.ajustes.lineaConFactura(linea));
    return costosEnMemoria(this.kardex, lineas, this.repartos);
  }

  async cambiarSoporte({ lineaId }: { lineaId: string }, cambio: CambioDeSoporte): Promise<void> {
    const linea = this.todas().find((candidata) => candidata.id === lineaId)!;
    const { conSoporte, soporteCompletadoEl, requiereFactura, ...datos } = cambio;
    Object.assign(linea, datos, requiereFactura === undefined ? {} : { requiereFactura });
    const extra = this.ajustes.extras.get(lineaId) ?? {};
    const delExtra = conSoporte === undefined ? {} : { conSoporte, soporteCompletadoEl };
    this.ajustes.extras.set(lineaId, { ...extra, ...delExtra });
  }

  async responderFactura(destino: { lineaIds: readonly string[] }, respuesta: RespuestaDeFactura): Promise<void> {
    for (const id of destino.lineaIds) this.ajustes.extras.set(id, { ...this.ajustes.extras.get(id), ...respuesta });
  }

  async marcarDocumento(documentoId: string): Promise<void> {
    this.documentosMarcados.push(documentoId);
  }
}

/** Los archivos que se ligan y se desligan: `disponibles` son los subidos y sin ligar de cada usuario. */
export class ArchivosDeSoporteEnMemoria implements ArchivosDeSoporte {
  readonly disponibles = new Map<string, string>();
  readonly desligados: { lineaId: string; archivoId: string }[] = [];

  async reclamar(archivoId: string, usuarioId: string): Promise<void> {
    if (this.disponibles.get(archivoId) !== usuarioId) throw new SoporteNoValido();
    this.disponibles.delete(archivoId);
  }

  async desligar(lineaId: string, archivoId: string): Promise<HuellaDeArchivo> {
    this.desligados.push({ lineaId, archivoId });
    return { archivoId, sha256: `huella-${archivoId}`, sha256Recibido: null };
  }
}
