import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Cultivos necesita de una bodega de Inventarios para elegir de dónde salen los insumos. */
export interface BodegaParaAplicar {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

/** Lo que hay de un artículo en una bodega (y en un lote, si lo lleva). */
export interface ExistenciaParaAplicar {
  bodegaId: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  cantidad: string;
  unidadBaseNombre: string;
}

export class ApiReferenciasDeAplicacion {
  constructor(private readonly http: ClienteHttp) {}

  /** Las bodegas de Inventarios (requiere poder verlas). */
  bodegas() {
    return this.http.obtener<BodegaParaAplicar[]>('/inventarios/bodegas');
  }

  /** Lo que hay en una bodega (requiere ver existencias): solo filas con cantidad. */
  existencias(bodegaId: string) {
    return this.http.obtener<ExistenciaParaAplicar[]>('/inventarios/existencias', { bodegaId });
  }
}

export const apiReferenciasDeAplicacion = new ApiReferenciasDeAplicacion(clienteHttp);
