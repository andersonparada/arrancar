import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type TipoDeProducto = 'articulo' | 'platillo' | 'servicio' | 'bien_sin_existencia' | 'combo';
export type DescargaDeProducto = 'existencia' | 'receta' | 'ninguna';

/** Un componente de un combo: el producto y cuántas unidades lleva (texto con hasta 4 decimales). */
export interface ComponenteDeCombo {
  productoId: string;
  productoNombre: string;
  cantidad: string;
}

/** Producto tal como lo manda el servidor. */
export interface Producto {
  id: string;
  nombre: string;
  codigo: string | null;
  tipo: TipoDeProducto;
  articuloId: string | null;
  articuloNombre: string | null;
  descarga: DescargaDeProducto;
  precio: string;
  categoriaDeVenta: string | null;
  conceptoDeIngresoId: string | null;
  conceptoDeIngresoNombre: string | null;
  claseFiscal: 'gravada' | 'exenta';
  /** La base legal de la exención; sin mandarlo se conserva la que había. */
  escenarioDeExencion?: number | null;
  activo: boolean;
  componentes: ComponenteDeCombo[];
  /** El precio se pacta en cada venta: `precio` es el menor que se acepta sin autorización. */
  precioAlVender?: boolean;
  /** «No pasa por bodega»: se vende aunque se controlen existencias. */
  fueraDeBodega?: boolean;
}

/** Lo que se manda al guardar: `descarga` solo cuenta en un platillo; los componentes, solo en un combo. */
export type DatosProducto = Omit<
  Producto,
  'id' | 'articuloNombre' | 'conceptoDeIngresoNombre' | 'componentes' | 'descarga'
> & {
  descarga: DescargaDeProducto | null;
  componentes: { productoId: string; cantidad: string }[];
};

const RUTA = '/cuentas-por-cobrar/productos';

export class ApiProductos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Producto[]>(RUTA);
  }

  /** Los artículos con una receta que se hace al momento de venderlos; vacío sin Recetas y producción. */
  articulosAlMomento() {
    return this.http.obtener<string[]>(`${RUTA}/articulos-al-momento`);
  }

  obtener(id: string) {
    return this.http.obtener<Producto>(`${RUTA}/${id}`);
  }

  crear(datos: DatosProducto) {
    return this.http.crear<Producto>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosProducto) {
    return this.http.reemplazar<Producto>(`${RUTA}/${id}`, datos);
  }

  /** Con el control de existencias apagado: pasan a bien sin existencia, todos o ninguno. */
  venderSinControl(productoIds: string[]) {
    return this.http.crear<Producto[]>(`${RUTA}/vender-sin-control`, { productoIds });
  }

  /** Con el control encendido: un bien sin existencia pasa a descargar de un artículo. */
  vincularArticulo(id: string, articuloId: string) {
    return this.http.crear<Producto>(`${RUTA}/${id}/vincular-articulo`, { articuloId });
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiProductos = new ApiProductos(clienteHttp);
