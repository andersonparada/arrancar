import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type PapelDeProducto = 'principal' | 'coproducto' | 'subproducto';

/** Lo que se guarda de un producto del cultivo; los decimales viajan como texto. */
export interface DatosDeProducto {
  articuloId: string;
  /** Sin destino: el producto sale en cualquier destino. */
  destinoId: string | null;
  papel: PapelDeProducto;
  precioDeReferencia: string | null;
  costosDeVentaEstimados: string | null;
  cuentaEnProduccion: boolean;
  mermaNormalPct: string | null;
}

/** Producto de un cultivo tal como lo manda el servidor. */
export interface ProductoDeCultivo extends DatosDeProducto {
  id: string;
  articuloNombre: string;
  /** La unidad base del artículo (la de Inventarios). */
  unidadBaseNombre: string;
  destinoNombre: string | null;
  /** Tiene cosechas en ciclos sin cerrar. */
  conCosechasAbiertas?: boolean;
}

export class ApiProductosDeCultivo {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel los productos de todos los cultivos. */
  get intercambio() {
    return intercambioDe(this.http, '/cultivos/productos-de-cultivo');
  }

  listar(cultivoId: string) {
    return this.http.obtener<ProductoDeCultivo[]>(`/cultivos/cultivos/${cultivoId}/productos`);
  }

  /** Reemplaza la lista completa de productos del cultivo. */
  guardar(cultivoId: string, productos: DatosDeProducto[]) {
    return this.http.reemplazar<ProductoDeCultivo[]>(`/cultivos/cultivos/${cultivoId}/productos`, { productos });
  }
}

export const apiProductosDeCultivo = new ApiProductosDeCultivo(clienteHttp);
