import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un artículo de Inventarios que se puede vender. */
export interface ArticuloParaVender {
  id: string;
  codigo: string;
  nombre: string;
  unidadBaseNombre: string | null;
  activo: boolean;
}

/** Un concepto de ingreso del Libro de ventas. */
export interface ConceptoDeIngresoParaElegir {
  id: string;
  nombre: string;
  tipo: 'bien' | 'servicio';
  activo: boolean;
}

/** Lo que el formulario del producto toma de otros módulos (Inventarios y Libro de ventas), solo para elegir. */
export class ApiOpcionesDeProducto {
  constructor(private readonly http: ClienteHttp) {}

  articulos() {
    return this.http.obtener<ArticuloParaVender[]>('/inventarios/articulos');
  }

  escenariosDeExencion() {
    return this.http.obtener<{ numero: number; texto: string }[]>(
      '/cuentas-por-cobrar/productos/escenarios-de-exencion',
    );
  }

  conceptosDeIngreso() {
    return this.http.obtener<ConceptoDeIngresoParaElegir[]>('/libro-de-ventas/conceptos-de-ingreso');
  }
}

export const apiOpcionesDeProducto = new ApiOpcionesDeProducto(clienteHttp);
