import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface RenglonDeMenu {
  productoId: string;
  producto: string;
  /** El precio del producto. */
  precio: string;
  precioDelDia: string | null;
  cupo: number | null;
}

export interface Menu {
  id: string;
  fecha: string;
  nombre: string;
  activo: boolean;
  renglones: RenglonDeMenu[];
}

export interface DatosDeMenu {
  fecha: string;
  nombre: string;
  activo: boolean;
  renglones: { productoId: string; precioDelDia: string | null; cupo: number | null }[];
}

/** Lo que se lista para armar el menú: sin costos, existencias ni cajas. */
export interface ProductoParaElMenu {
  id: string;
  nombre: string;
  precio: string;
  activo: boolean;
}

const RUTA = '/cuentas-por-cobrar/menus';

export class ApiMenus {
  constructor(private readonly http: ClienteHttp) {}

  listar(fecha: string) {
    return this.http.obtener<Menu[]>(RUTA, { fecha });
  }

  productos() {
    return this.http.obtener<ProductoParaElMenu[]>(`${RUTA}/productos`);
  }

  crear(datos: DatosDeMenu) {
    return this.http.crear<Menu>(RUTA, datos);
  }

  actualizar(menuId: string, datos: DatosDeMenu) {
    return this.http.reemplazar<Menu>(`${RUTA}/${menuId}`, datos);
  }

  eliminar(menuId: string) {
    return this.http.eliminar(`${RUTA}/${menuId}`);
  }
}

export const apiMenus = new ApiMenus(clienteHttp);
