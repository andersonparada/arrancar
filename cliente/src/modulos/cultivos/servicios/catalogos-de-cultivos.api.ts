import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Cultivo } from './cultivos.api';
import type { Destino } from './destinos.api';
import type { LocalidadParaElegir, ParcelaParaSembrar } from './referencias-de-siembra.api';
import type { Rubro } from './rubros.api';
import type { TipoDeLabor } from './tipos-de-labor.api';
import type { Variedad } from './variedades.api';

/** Un ciclo abierto con sus parcelas, para registrar una labor. */
export interface CicloParaLabor {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  estado: 'planificado' | 'en_curso';
  /** La que copió el ciclo con su primera cosecha; nula si aún no tiene. */
  baseDeLaCosecha: 'parcela_anotada' | 'area_sembrada' | null;
  parcelas: Array<{ parcelaId: string; parcelaCodigo: string; parcelaNombre: string; areaSembradaM2: string }>;
}

/** Un producto que un ciclo puede cosechar, sin precios ni costos. */
export interface ProductoParaCosechar {
  articuloId: string;
  articuloNombre: string;
  papel: 'principal' | 'coproducto' | 'subproducto';
  mermaNormalPct: string | null;
}

/** Un ciclo cerrado que todavía recibe subproductos (`costo_cero` u `otros_ingresos`, dentro de la ventana de días). */
export interface CicloCerradoParaSubproducto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  fechaDeCierre: string;
  /** Para decir de qué parcela salió el subproducto. */
  parcelas: CicloParaLabor['parcelas'];
  baseDeLaCosecha: CicloParaLabor['baseDeLaCosecha'];
}

/** Los productos del ciclo en curso (de su destino o sin destino), ya sin repetir artículo. */
export interface ProductosDeCiclo {
  cicloId: string;
  productos: ProductoParaCosechar[];
}

/** Una bodega de su alcance donde puede entrar la cosecha: solo nombre, sin existencias ni costos. */
export interface BodegaParaCosechar {
  id: string;
  nombre: string;
}

/** La bodega de la última cosecha del usuario en un ciclo con un producto. */
export interface UltimaBodegaDeCosecha {
  cicloId: string;
  articuloId: string;
  bodegaId: string;
}

/** Lo que Cultivos ofrece para elegir; lo que el usuario no necesita según sus permisos llega vacío. */
export interface CatalogosDeCultivos {
  localidades: LocalidadParaElegir[];
  parcelas: ParcelaParaSembrar[];
  cultivos: Cultivo[];
  variedades: Variedad[];
  destinos: Destino[];
  /** Los cultivos con productos ligados a un destino: en ellos se muestra el «Destino» del ciclo. */
  cultivosConDestino: string[];
  rubros: Rubro[];
  tiposDeLabor: TipoDeLabor[];
  ciclosParaLabor: CicloParaLabor[];
  /** Para quien registra cosechas o pérdidas: lo que pide su pantalla sin permisos de ciclos ni de cultivos. */
  productosDeCiclos: ProductosDeCiclo[];
  /** Los ciclos cerrados que aún reciben subproductos; vacío si la empresa no los acepta (`rechazar`). */
  ciclosCerradosParaSubproductos: CicloCerradoParaSubproducto[];
  /** Los subproductos de cada ciclo cerrado de la lista anterior: de un ciclo cerrado no entra nada más. */
  productosDeCiclosCerrados: ProductosDeCiclo[];
  /** Para quien registra cosechas: las bodegas de su alcance, sin pedir permisos de Inventarios. */
  bodegasParaCosechar: BodegaParaCosechar[];
  ultimasBodegasDeCosecha: UltimaBodegaDeCosecha[];
}

export class ApiCatalogosDeCultivos {
  constructor(private readonly http: ClienteHttp) {}

  /** Las listas de las ventanas de ciclos, plantaciones y presupuesto, sin pedir permisos de Parcelas ni de los catálogos. */
  obtener() {
    return this.http.obtener<CatalogosDeCultivos>('/cultivos/catalogos');
  }

  /** La línea de lo que se activó al encender Ganadería; el servidor la entrega una sola vez. */
  avisoDeGanado() {
    return this.http.crear<{ aviso: string | null }>('/cultivos/catalogos/aviso-de-ganado');
  }
}

export const apiCatalogosDeCultivos = new ApiCatalogosDeCultivos(clienteHttp);
