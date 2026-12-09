import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface OpcionDeCatalogo {
  id: string;
  nombre: string;
}

export interface ArticuloParaElegir extends OpcionDeCatalogo {
  codigo: string;
}

/** Un potrero que se elige como ubicación del animal; `localidadId` es su finca. */
export interface PotreroParaElegir extends OpcionDeCatalogo {
  localidadId: string;
}

export interface RazaParaElegir extends OpcionDeCatalogo {
  especie: string;
}

/** Lo que Ganadería ofrece para elegir sin pedir los permisos de Empresas, Terceros ni Inventarios. */
export interface CatalogosDeGanaderia {
  fincas: OpcionDeCatalogo[];
  terceros: OpcionDeCatalogo[];
  articulos: ArticuloParaElegir[];
  parcelas: PotreroParaElegir[];
  razas: RazaParaElegir[];
  fierros: OpcionDeCatalogo[];
}

export class ApiCatalogosDeGanaderia {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<CatalogosDeGanaderia>('/ganaderia/catalogos');
  }
}

export const apiCatalogosDeGanaderia = new ApiCatalogosDeGanaderia(clienteHttp);
