import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeTraslado = 'vigente' | 'anulado';
export type ClaseDeTraslado = 'interno' | 'entre_fincas';

/** Un traslado tal como lo manda el servidor en la lista; los nombres de finca son nulos si el operador no la ve. */
export interface Traslado {
  id: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  localidadDeOrigenId: string;
  localidadDeOrigenNombre: string | null;
  localidadDeDestinoId: string;
  localidadDeDestinoNombre: string | null;
  parcelaDeDestinoId: string | null;
  parcelaDeDestinoNombre: string | null;
  loteId: string | null;
  loteNombre: string | null;
  clase: ClaseDeTraslado;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  transportista: string | null;
  placa: string | null;
  cabezas: number;
  estado: EstadoDeTraslado;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** El lote que viajó completo de finca tiene o dejó una instalación: anular lo regresa sin ella. */
  conInstalacion?: boolean;
}

export interface AnimalDelTraslado {
  id: string;
  arete: string | null;
  categoria: string;
}

export interface FichaDeTraslado extends Traslado {
  animales: AnimalDelTraslado[];
  cabezasDeLote?: { loteId: string; loteDeDestinoId: string; categoria: string; cabezas: number }[];
}

export interface AvisoDeTraslado {
  codigo: 'guia_de_movilizacion_faltante' | 'potrero_sin_pastoreo' | 'animales_salieron_del_lote';
  mensaje: string;
}

/** Lo que responde trasladar: el traslado y lo que conviene avisar. */
export interface ResultadoDeTraslado {
  traslado: FichaDeTraslado;
  avisos: AvisoDeTraslado[];
}

/** Lo que se manda para trasladar: animales sueltos o un lote completo (uno de los dos), y a dónde. */
export interface DatosDeTraslado {
  fecha: string;
  animalIds: string[] | null;
  loteId: string | null;
  localidadDeDestinoId: string;
  parcelaDeDestinoId: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  transportista: string | null;
  placa: string | null;
  observaciones: string | null;
  /** Solo de un lote por cabezas: lo que se va (sin ellas viaja completo) y el lote que lo recibe. */
  lineas?: { categoria: string; cabezas: number }[];
  loteDeDestinoId?: string;
  claveDeCaptura?: string;
}

export interface FiltrosDeTraslados {
  localidadId?: string;
  estado?: EstadoDeTraslado;
  desde?: string;
  hasta?: string;
}

const RUTA = '/ganaderia/traslados';

export class ApiTraslados {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeTraslados = {}) {
    return this.http.obtener<Traslado[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeTraslado>(`${RUTA}/${id}`);
  }

  trasladar(datos: DatosDeTraslado) {
    return this.http.crear<ResultadoDeTraslado>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<FichaDeTraslado>(`${RUTA}/${id}/anulacion`, { motivo });
  }
}

export const apiTraslados = new ApiTraslados(clienteHttp);
