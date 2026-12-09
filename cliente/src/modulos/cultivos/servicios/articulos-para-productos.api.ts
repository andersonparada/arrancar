import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que Cultivos necesita de un artículo de Inventarios para elegirlo como producto de cosecha. */
export interface ArticuloParaProducto {
  id: string;
  codigo: string;
  nombre: string;
  tipoDeInventario: string;
  manejaLotes: boolean;
  unidadBaseNombre: string | null;
  activo: boolean;
}

export class ApiArticulosParaProductos {
  constructor(private readonly http: ClienteHttp) {}

  /** Los artículos de Inventarios (requiere poder verlos); la pantalla se queda con los productos terminados. */
  listar() {
    return this.http.obtener<ArticuloParaProducto[]>('/inventarios/articulos');
  }
}

export const apiArticulosParaProductos = new ApiArticulosParaProductos(clienteHttp);
