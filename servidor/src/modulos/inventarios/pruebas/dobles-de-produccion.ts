import type { DependenciasDeProduccion } from '../aplicacion/casos-uso/produccion/dependencias-de-produccion.js';
import type { DependenciasDelKardex } from '../aplicacion/kardex/dependencias-del-kardex.js';
import type { LoteDto, SolicitudDeLote } from '../aplicacion/dto/lote.dto.js';
import type { AlmacenDeLotes } from '../aplicacion/puertos/almacen-de-lotes.js';
import type {
  ConsultasDeProduccion,
  EntradaDeProduccionDeOrigen,
} from '../aplicacion/puertos/consultas-de-produccion.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

/** Las entradas de producción leídas de los movimientos y documentos en memoria. */
export class ConsultasDeProduccionEnMemoria implements ConsultasDeProduccion {
  /** Documentos que la «RLS» del doble no deja ver (una bodega fuera del alcance del operador). */
  readonly ocultos = new Set<string>();

  constructor(private readonly kardex: KardexEnMemoria) {}

  async entradasDeProduccion(documentoIds: readonly string[]): Promise<EntradaDeProduccionDeOrigen[]> {
    const { movimientos, documentosGuardados } = this.kardex;
    return movimientos
      .filter((m) => m.vigente && m.tipo === 'entrada' && documentoIds.includes(m.documentoId))
      .filter((m) => !this.ocultos.has(m.documentoId))
      .flatMap((m) => {
        const documento = documentosGuardados.get(m.documentoId)!;
        if (documento.clase !== 'entrada_de_produccion') return [];
        return [
          {
            movimientoId: m.id,
            articuloId: m.articuloId,
            fecha: m.fecha,
            cantidad: m.cantidad,
            costoTotal: m.costoTotal,
            documentoId: documento.id,
            moduloDeOrigen: documento.moduloDeOrigen!,
            documentoDeOrigenId: documento.documentoDeOrigenId!,
          },
        ];
      });
  }
}

/** Los lotes de los artículos, en memoria. */
export class LotesEnMemoria implements AlmacenDeLotes {
  readonly lotes: LoteDto[] = [];

  constructor(private readonly kardex: KardexEnMemoria) {}

  async listar(articuloId: string): Promise<LoteDto[]> {
    return this.lotes.filter((lote) => lote.articuloId === articuloId);
  }

  async agregar(_empresaId: string, articuloId: string, datos: SolicitudDeLote): Promise<LoteDto> {
    const lote = { id: `lote-${this.lotes.length + 1}`, articuloId, ...datos } as LoteDto;
    this.lotes.push(lote);
    this.kardex.lotesDelCatalogo.set(lote.id, { id: lote.id, articuloId });
    return lote;
  }
}

/** Las dependencias de las órdenes de producción sobre el mismo kardex en memoria del escenario. */
export function dependenciasDeProduccionEnMemoria(
  dependencias: DependenciasDelKardex,
  kardex: KardexEnMemoria,
): DependenciasDeProduccion & { produccion: ConsultasDeProduccionEnMemoria; lotes: LotesEnMemoria } {
  return { ...dependencias, produccion: new ConsultasDeProduccionEnMemoria(kardex), lotes: new LotesEnMemoria(kardex) };
}
