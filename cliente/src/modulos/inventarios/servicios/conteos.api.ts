import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeConteo = 'en_curso' | 'cerrado' | 'anulado';

/** Una línea del conteo. Las cantidades viajan como texto con 4 decimales, en la unidad base; no llevan costos. */
export interface LineaDeConteo {
  articuloId: string;
  articuloCodigo: string;
  articuloCodigoDeBarras: string | null;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  unidadBaseNombre: string;
  existenciaTeorica: string;
  existenciaAlCerrar: string | null;
  contado: string | null;
  diferencia: string | null;
  leidoPorCodigo: boolean;
  observacion: string | null;
}

export interface ResumenDeConteo {
  esperados: number;
  contados: number;
  pendientes: number;
  conDiferencia: number;
}

/** Un conteo; la lista no trae las líneas. */
export interface Conteo {
  id: string;
  numero: number;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  categoriaId: string | null;
  categoriaNombre: string | null;
  congeladoEn: string;
  bloqueaLaBodega: boolean;
  estado: EstadoDeConteo;
  participantes: string | null;
  observaciones: string | null;
  cerradoEn: string | null;
  motivoDeAnulacion: string | null;
  ajusteId: string | null;
  ajusteNumero: number | null;
  resumen: ResumenDeConteo;
  lineas: LineaDeConteo[];
}

export interface ActaDeConteo extends Conteo {
  notaDeLaBodega: string;
}

export interface ResultadoDeConteoDeArticulo {
  linea: LineaDeConteo;
  resumen: ResumenDeConteo;
}

export interface FiltrosDeConteos {
  estado?: EstadoDeConteo;
  bodegaId?: string;
  desde?: string;
  hasta?: string;
}

export interface DatosDeConteo {
  bodegaId: string;
  categoriaId: string | null;
  fecha: string | null;
  participantes: string | null;
  observaciones: string | null;
}

/** Lo contado de un artículo: por su id o por el código que se leyó (el del artículo o el de barras). */
export interface DatosDeLectura {
  articuloId: string | null;
  codigo: string | null;
  loteId: string | null;
  contado: string;
  observacion: string | null;
}

export interface DatosDeCierre {
  confirmarNoContados: boolean;
  participantes: string | null;
}

const RUTA = '/inventarios/conteos';

export class ApiConteos {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeConteos = {}) {
    return this.http.obtener<Conteo[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<Conteo>(`${RUTA}/${id}`);
  }

  acta(id: string) {
    return this.http.obtener<ActaDeConteo>(`${RUTA}/${id}/acta`);
  }

  abrir(datos: DatosDeConteo) {
    return this.http.crear<Conteo>(RUTA, datos);
  }

  /** Anota lo contado; se puede repetir: gana la última lectura. */
  contar(id: string, datos: DatosDeLectura) {
    return this.http.crear<ResultadoDeConteoDeArticulo>(`${RUTA}/${id}/contar`, datos);
  }

  cerrar(id: string, datos: DatosDeCierre) {
    return this.http.crear<Conteo>(`${RUTA}/${id}/cerrar`, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Conteo>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiConteos = new ApiConteos(clienteHttp);
