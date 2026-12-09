import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Producto sanitario tal como lo manda el servidor. */
export interface ProductoSanitario {
  id: string;
  nombre: string;
  tipo: 'vacuna' | 'desparasitante' | 'antibiotico' | 'antiinflamatorio' | 'vitamina' | 'hormonal' | 'otro';
  principioActivo: string | null;
  diasDeRetiroDeLeche: number;
  diasDeRetiroDeCarne: number;
  dosisSugerida: string | null;
  unidadDeDosis: 'ml' | 'cc' | 'g' | 'mg' | 'dosis' | 'tableta' | 'otra' | null;
  articuloId: string | null;
  /** El nombre del artículo de Inventarios ligado (solo lectura). */
  articuloNombre: string | null;
  activo: boolean;
}

export type DatosProductoSanitario = Omit<ProductoSanitario, 'id' | 'articuloNombre'>;

const RUTA = '/ganaderia/productos-sanitarios';

export class ApiProductosSanitarios {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<ProductoSanitario[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<ProductoSanitario>(`${RUTA}/${id}`);
  }

  crear(datos: DatosProductoSanitario) {
    return this.http.crear<ProductoSanitario>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosProductoSanitario) {
    return this.http.reemplazar<ProductoSanitario>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiProductosSanitarios = new ApiProductosSanitarios(clienteHttp);
