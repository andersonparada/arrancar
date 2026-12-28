import type { TipoDeInstalacion } from './instalaciones.api';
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
  /** De pastoreo hoy: se ofrece antes que las demás. */
  dePastoreo: boolean;
}

export interface RazaParaElegir extends OpcionDeCatalogo {
  especie: string;
}

/** Un producto sanitario activo para aplicar, con sus días de retiro. */
export interface ProductoParaAplicar extends OpcionDeCatalogo {
  diasDeRetiroDeLeche: number;
  diasDeRetiroDeCarne: number;
  dosisSugerida: string | null;
  unidadDeDosis: string | null;
  /** El artículo de Inventarios ligado; sin él, la aplicación no descuenta de una bodega. */
  articuloId: string | null;
}

/** Una instalación activa, con lo que cabe y lo que ya hay. */
export interface InstalacionParaElegir extends OpcionDeCatalogo {
  localidadId: string;
  tipo: TipoDeInstalacion;
  capacidad: number | null;
  cabezas: number;
}

/** Lo que Ganadería ofrece para elegir sin pedir los permisos de Empresas, Terceros ni Inventarios. */
export interface CatalogosDeGanaderia {
  fincas: OpcionDeCatalogo[];
  terceros: OpcionDeCatalogo[];
  articulos: ArticuloParaElegir[];
  parcelas: PotreroParaElegir[];
  razas: RazaParaElegir[];
  fierros: OpcionDeCatalogo[];
  productosSanitarios: ProductoParaAplicar[];
  instalaciones: InstalacionParaElegir[];
}

export class ApiCatalogosDeGanaderia {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<CatalogosDeGanaderia>('/ganaderia/catalogos');
  }
}

export const apiCatalogosDeGanaderia = new ApiCatalogosDeGanaderia(clienteHttp);
