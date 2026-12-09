import type {
  ArticuloParaMovimiento,
  BodegaParaMovimiento,
  CatalogosDelKardex,
  LoteParaMovimiento,
} from '../aplicacion/puertos/catalogos-del-kardex.js';
import type { UnidadParaConvertir } from '../dominio/conversion-a-base.js';
import type { ConversionDeArticulo } from '../dominio/conversion.js';

/** Los catálogos que el kardex consulta (artículos, unidades, lotes y bodegas), en memoria. */
export class CatalogosEnMemoria implements CatalogosDelKardex {
  readonly articulosDelCatalogo = new Map<string, ArticuloParaMovimiento>();
  readonly unidadesDelCatalogo = new Map<string, UnidadParaConvertir>();
  readonly conversiones = new Map<string, ConversionDeArticulo[]>();
  readonly lotesDelCatalogo = new Map<string, LoteParaMovimiento>();
  readonly bodegasDelCatalogo = new Map<string, BodegaParaMovimiento>();
  /** Bodegas que existen pero el usuario no tiene asignadas: `bodega` no las encuentra. */
  readonly bodegasOcultas = new Set<string>();
  /** El orden de los candados y de la lectura de artículos, para probar que el candado va primero. */
  readonly orden: string[] = [];

  async articulos(ids: readonly string[]): Promise<ArticuloParaMovimiento[]> {
    this.orden.push('leer_articulos');
    return ids.flatMap((id) => this.articulosDelCatalogo.get(id) ?? []);
  }

  async unidades(ids: readonly string[]): Promise<UnidadParaConvertir[]> {
    return ids.flatMap((id) => this.unidadesDelCatalogo.get(id) ?? []);
  }

  async conversionesDe(articuloIds: readonly string[]): Promise<Map<string, ConversionDeArticulo[]>> {
    return new Map(articuloIds.map((id) => [id, this.conversiones.get(id) ?? []]));
  }

  async lotes(ids: readonly string[]): Promise<LoteParaMovimiento[]> {
    return ids.flatMap((id) => this.lotesDelCatalogo.get(id) ?? []);
  }

  async bodega(id: string): Promise<BodegaParaMovimiento | null> {
    return this.bodegasOcultas.has(id) ? null : (this.bodegasDelCatalogo.get(id) ?? null);
  }

  /** Las bodegas que el usuario «no ve» (las de `bodegasOcultas`) igual existen para elegirlas como destino. */
  async bodegaParaTraslado(id: string): Promise<BodegaParaMovimiento | null> {
    return this.bodegasDelCatalogo.get(id) ?? null;
  }

  async exigirReferencias(): Promise<void> {}
}
