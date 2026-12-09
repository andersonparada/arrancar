import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface OpcionDeCatalogo {
  id: string;
  nombre: string;
}

export interface ArticuloParaElegir extends OpcionDeCatalogo {
  codigo: string;
}

/** Lo que Ganadería ofrece para elegir sin pedir los permisos de Empresas, Terceros ni Inventarios. */
export interface CatalogosDeGanaderia {
  fincas: OpcionDeCatalogo[];
  terceros: OpcionDeCatalogo[];
  articulos: ArticuloParaElegir[];
}

export class ApiCatalogosDeGanaderia {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<CatalogosDeGanaderia>('/ganaderia/catalogos');
  }
}

export const apiCatalogosDeGanaderia = new ApiCatalogosDeGanaderia(clienteHttp);
