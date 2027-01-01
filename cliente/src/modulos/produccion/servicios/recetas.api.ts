import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type SeHace = 'por_lote' | 'al_vender';
export type Rinde = 'un_producto' | 'varios';
export type ClaseDeProducto = 'principal' | 'subproducto';

export interface ProductoDeReceta {
  articuloId: string;
  unidadId: string;
  clase: ClaseDeProducto;
  /** Por unidad base. Falta sin permiso de ver costos. */
  precioDeReferencia?: string | null;
  sinIva: boolean;
  usarSiemprePrecio: boolean;
  diasDeVida: number | null;
}

export interface ProductoDeRecetaVisto extends ProductoDeReceta {
  articuloCodigo: string;
  articuloNombre: string;
  unidadNombre: string;
}

export interface ArticuloDeRenglon {
  articuloId: string;
  cantidad: string;
  unidadId: string;
  mermaPorcentaje: string;
  principal: boolean;
}

export interface ArticuloDeRenglonVisto extends ArticuloDeRenglon {
  articuloCodigo: string;
  articuloNombre: string;
  unidadNombre: string;
}

export interface Renglon {
  nombre: string;
  veces: number;
  seEligeAlVender: boolean;
  sePuedeQuitar: boolean;
  /** La materia prima de una receta que da varios productos. */
  esBase?: boolean;
  articulos: ArticuloDeRenglon[];
}

export interface RenglonVisto extends Omit<Renglon, 'articulos'> {
  id: string;
  orden: number;
  articulos: ArticuloDeRenglonVisto[];
}

export interface DatosDeVersion {
  rendimiento: string;
  unidadId: string;
  manoDeObra: string;
  gastosIndirectos: string;
  diasDeVida: number | null;
  preparacion: string | null;
  renglones: Renglon[];
  rendimientoNormal?: string | null;
  productos?: ProductoDeReceta[];
}

export interface Version extends Omit<DatosDeVersion, 'renglones' | 'manoDeObra' | 'gastosIndirectos' | 'productos'> {
  id: string;
  numero: number;
  estado: 'borrador' | 'publicada';
  vigenteDesde: string | null;
  unidadNombre: string;
  /** Faltan sin permiso de ver costos. */
  manoDeObra?: string;
  gastosIndirectos?: string;
  renglones: RenglonVisto[];
  productos?: ProductoDeRecetaVisto[];
  costoEsperado?: { total: string; porUnidad: string };
  /** Materia prima y productos se pesan: lo normal es un porcentaje. */
  sePesaTodo?: boolean;
}

export interface DatosDeReceta {
  /** Nulo cuando da varios productos. */
  articuloId: string | null;
  rinde?: Rinde;
  nombre: string;
  seHace: SeHace;
  version: DatosDeVersion;
}

export interface Receta {
  id: string;
  articuloId: string | null;
  rinde?: Rinde;
  articuloNombre: string;
  nombre: string;
  seHace: SeHace;
  activa: boolean;
  versiones: Version[];
}

export interface RecetaEnLista {
  id: string;
  nombre: string;
  articuloNombre: string;
  seHace: SeHace;
  activa: boolean;
  versionVigente: number | null;
  tieneBorrador: boolean;
}

export interface CifrasDePreparados {
  cantidad: string;
  /** Faltan sin permiso de ver costos. */
  costo?: string;
  costoPorUnidad?: string;
}

export interface Preparados {
  unidad: string;
  esteMes: CifrasDePreparados;
  total: CifrasDePreparados;
}

const RUTA = '/produccion/recetas';

export class ApiRecetas {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar a Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(incluirInactivas: boolean) {
    return this.http.obtener<RecetaEnLista[]>(RUTA, { incluirInactivas });
  }

  obtener(id: string) {
    return this.http.obtener<Receta>(`${RUTA}/${id}`);
  }

  /** Lo vendido de una receta que se hace al momento. */
  preparados(id: string) {
    return this.http.obtener<Preparados>(`${RUTA}/${id}/preparados`);
  }

  crear(datos: DatosDeReceta) {
    return this.http.crear<Receta>(RUTA, datos);
  }

  /** Deja lo escrito como borrador; lo publicado sigue rigiendo. */
  guardarBorrador(id: string, datos: DatosDeReceta) {
    return this.http.reemplazar<Receta>(`${RUTA}/${id}`, datos);
  }

  publicar(id: string, vigenteDesde: string) {
    return this.http.crear<Receta & { avisos?: string[] }>(`${RUTA}/${id}/publicar`, { vigenteDesde });
  }

  cambiarForma(id: string) {
    return this.http.crear<{ receta: Receta; avisos: string[] }>(`${RUTA}/${id}/cambiar-forma`, {});
  }

  cambiarEstado(id: string, activa: boolean) {
    return this.http.crear<Receta & { avisos?: string[] }>(`${RUTA}/${id}/${activa ? 'reactivar' : 'inactivar'}`, {});
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiRecetas = new ApiRecetas(clienteHttp);
