import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que una receta necesita saber de un artículo y de una unidad de la bodega. */
export interface ArticuloParaReceta {
  id: string;
  codigo: string;
  nombre: string;
  tipoDeInventario: string;
  unidadBaseId: string;
  activo: boolean;
}

export interface UnidadParaReceta {
  id: string;
  nombre: string;
  magnitud: string;
  factorALaReferencia: string | null;
  activo: boolean;
}

/** Los artículos, sus unidades y sus empaques, de la misma API que usan las pantallas de las bodegas. */
export class ApiCatalogosDeReceta {
  constructor(private readonly http: ClienteHttp) {}

  articulos() {
    return this.http.obtener<ArticuloParaReceta[]>('/inventarios/articulos');
  }

  unidades() {
    return this.http.obtener<UnidadParaReceta[]>('/inventarios/unidades');
  }

  empaques(articuloId: string) {
    return this.http.obtener<{ unidadId: string }[]>(`/inventarios/articulos/${articuloId}/conversiones`);
  }
}

export const apiCatalogosDeReceta = new ApiCatalogosDeReceta(clienteHttp);
