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
  parcelas: Array<{ parcelaId: string; parcelaCodigo: string; parcelaNombre: string }>;
}

/** Lo que Cultivos ofrece para elegir; lo que el usuario no necesita según sus permisos llega vacío. */
export interface CatalogosDeCultivos {
  localidades: LocalidadParaElegir[];
  parcelas: ParcelaParaSembrar[];
  cultivos: Cultivo[];
  variedades: Variedad[];
  destinos: Destino[];
  rubros: Rubro[];
  tiposDeLabor: TipoDeLabor[];
  ciclosParaLabor: CicloParaLabor[];
}

export class ApiCatalogosDeCultivos {
  constructor(private readonly http: ClienteHttp) {}

  /** Las listas de las ventanas de ciclos, plantaciones y presupuesto, sin pedir permisos de Parcelas ni de los catálogos. */
  obtener() {
    return this.http.obtener<CatalogosDeCultivos>('/cultivos/catalogos');
  }
}

export const apiCatalogosDeCultivos = new ApiCatalogosDeCultivos(clienteHttp);
