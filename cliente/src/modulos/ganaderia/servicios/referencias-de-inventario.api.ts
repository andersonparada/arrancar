import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Ganadería necesita de una bodega de Inventarios para elegir de dónde sale lo que se descarga. */
export interface BodegaParaDescargar {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

/** Lo que hay de un artículo en una bodega (y en un lote de inventario, si lo lleva). */
export interface ExistenciaParaDescargar {
  bodegaId: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  cantidad: string;
  unidadBaseNombre: string;
}

export class ApiReferenciasDeInventario {
  constructor(private readonly http: ClienteHttp) {}

  /** Las bodegas de Inventarios (requiere poder verlas). */
  bodegas() {
    return this.http.obtener<BodegaParaDescargar[]>('/inventarios/bodegas');
  }

  /** Lo que hay en una bodega (requiere ver existencias): solo filas con cantidad. */
  existencias(bodegaId: string) {
    return this.http.obtener<ExistenciaParaDescargar[]>('/inventarios/existencias', { bodegaId });
  }
}

export const apiReferenciasDeInventario = new ApiReferenciasDeInventario(clienteHttp);
