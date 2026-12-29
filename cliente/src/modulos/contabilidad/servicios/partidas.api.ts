import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type TipoDePartida =
  'diario' | 'ajuste' | 'reclasificacion' | 'apertura' | 'cierre' | 'traslado' | 'correccion' | 'automatica';
export type EstadoDePartida = 'borrador' | 'por_aprobar' | 'contabilizada' | 'anulada';

/** Una línea tal como la devuelve el servidor; el dinero viaja como texto. */
export interface LineaDePartida {
  numero: number;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  debe: string;
  haber: string;
  descripcion: string | null;
  terceroId: string | null;
  terceroNombre: string | null;
  /** La referencia de una lectura reservada, cuyo tercero no se puede nombrar (P-14). */
  referenciaReservada: string | null;
  localidadId: string | null;
  departamentoId: string | null;
}

/** Lo que muestra cada renglón de la lista. */
export interface PartidaEnLista {
  id: string;
  numero: number | null;
  anioDeNumero: number | null;
  tipo: TipoDePartida;
  estado: EstadoDePartida;
  fecha: string;
  ejercicio: number;
  mes: number;
  glosa: string;
  total: string;
  esConciliatoria: boolean;
  origenModulo: string | null;
  reversaDeId: string | null;
}

export interface Partida extends PartidaEnLista {
  fechaDelHecho: string | null;
  origenDocumentoId: string | null;
  reversadaPorId: string | null;
  referenciaDeRespaldo: string | null;
  tieneArchivoDeRespaldo: boolean;
  enviadaPor: string | null;
  aprobadaPor: string | null;
  aprobadaEn: string | null;
  anuladaEn: string | null;
  anuladaPor: string | null;
  motivoDeAnulacion: string | null;
  lineas: LineaDePartida[];
}

export interface PaginaDePartidas {
  elementos: PartidaEnLista[];
  total: number;
}

export interface LineaAEnviar {
  cuentaId: string;
  debe: string;
  haber: string;
  descripcion: string | null;
  terceroId: string | null;
  localidadId: string | null;
  departamentoId: string | null;
}

/** Lo que se manda para escribir una partida manual o cambiar su borrador. */
export interface DatosDePartida {
  tipo: TipoDePartida;
  fecha: string;
  periodo13: boolean;
  glosa: string;
  referenciaDeRespaldo: string | null;
  lineas: LineaAEnviar[];
}

export interface FiltrosDePartidas {
  desde?: string;
  hasta?: string;
  tipo?: TipoDePartida;
  estado?: EstadoDePartida;
  texto?: string;
  pagina?: number;
  limite?: number;
  [clave: string]: string | number | boolean | undefined;
}

const RUTA = '/contabilidad/partidas';

export class ApiPartidas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDePartidas = {}) {
    return this.http.obtener<PaginaDePartidas>(RUTA, filtros);
  }

  obtener(id: string) {
    return this.http.obtener<Partida>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDePartida) {
    return this.http.crear<Partida>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDePartida) {
    return this.http.reemplazar<Partida>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  enviar(id: string) {
    return this.http.crear<Partida>(`${RUTA}/${id}/enviar`);
  }

  aprobar(id: string) {
    return this.http.crear<Partida>(`${RUTA}/${id}/aprobar`);
  }

  devolver(id: string) {
    return this.http.crear<Partida>(`${RUTA}/${id}/devolver`);
  }

  contabilizar(id: string) {
    return this.http.crear<Partida>(`${RUTA}/${id}/contabilizar`);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Partida>(`${RUTA}/${id}/anular`, { motivo });
  }

  /** Devuelve la partida de la reversa; sin `fecha`, el servidor usa hoy. */
  reversar(id: string, datos: { motivo: string; fecha: string | null }) {
    return this.http.crear<Partida>(`${RUTA}/${id}/reversar`, datos);
  }

  subirRespaldo(id: string, archivo: File) {
    return this.http.subir<Partida>(`${RUTA}/${id}/respaldo`, archivo);
  }

  abrirRespaldo(id: string) {
    return this.http.descargar(`${RUTA}/${id}/respaldo`);
  }
}

export const apiPartidas = new ApiPartidas(clienteHttp);
