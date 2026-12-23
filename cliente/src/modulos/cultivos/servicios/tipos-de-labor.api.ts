import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Tipo de labor tal como lo manda el servidor. */
export interface TipoDeLabor {
  id: string;
  nombre: string;
  rubroId: string;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  esTransformacion: boolean;
  activo: boolean;
  /** Cómo se suele pagar a destajo (caja, sarta…); no lleva precio. */
  unidadSugerida: string | null;
  rubroNombre: string | null;
}

export type DatosTipoDeLabor = Omit<TipoDeLabor, 'id' | 'rubroNombre'>;

/** Una labor de la lista de un cultivo, comparada con el catálogo de la empresa. */
export interface LaborSugerida {
  nombre: string;
  rubro: string;
  /** Nulo: la empresa no tiene ese rubro activo. */
  rubroId: string | null;
  tipoDeLaborId: string | null;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  unidadSugerida: string | null;
  marcada: boolean;
  estado: 'nueva' | 'ofrecer_unidad' | 'ya_existe';
}

export interface ListaDeLabores {
  clave: string;
  nombre: string;
  labores: LaborSugerida[];
}

/** Los nombres marcados: las labores por crear y las que ya existen a las que se les pone la unidad. */
export interface LaboresPorAgregar {
  lista: string;
  labores: string[];
  unidades: string[];
}

export interface LaboresAgregadas {
  creadas: string[];
  conUnidad: string[];
}

const RUTA = '/cultivos/tipos-de-labor';
const SUGERIDAS = `${RUTA}/sugeridas`;

export class ApiTiposDeLabor {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  /** Las listas de labores por cultivo; pide el permiso de crear. */
  sugeridas() {
    return this.http.obtener<ListaDeLabores[]>(SUGERIDAS);
  }

  /** Agrega de una vez lo marcado (todo o nada); poner unidades pide además editar. */
  agregarSugeridas(datos: LaboresPorAgregar) {
    return this.http.crear<LaboresAgregadas>(SUGERIDAS, datos);
  }

  listar() {
    return this.http.obtener<TipoDeLabor[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<TipoDeLabor>(`${RUTA}/${id}`);
  }

  crear(datos: DatosTipoDeLabor) {
    return this.http.crear<TipoDeLabor>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosTipoDeLabor) {
    return this.http.reemplazar<TipoDeLabor>(`${RUTA}/${id}`, datos);
  }

  /** Solo si nadie lo usa; queda en la auditoría. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiTiposDeLabor = new ApiTiposDeLabor(clienteHttp);
