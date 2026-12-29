import type { EstadoDeSolicitud } from '../../dominio/solicitud/estados.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import type { ContenidoDeSolicitud } from './repositorio-de-solicitudes.js';

/** Qué hacer con una solicitud tomada, según dónde se había quedado. */
export type AccionDelEnvio = 'enviar' | 'consultar' | 'leer' | 'entregar';

/** Un turno sobre una solicitud: quien no tenga su `tomaId` no escribe. */
export interface Tomada {
  id: string;
  empresaId: string;
  cuentaId: string;
  solicitadaPor: string;
  operacion: 'emitir' | 'anular';
  accion: AccionDelEnvio;
  tomaId: string;
}

export interface CupoDeToma {
  limite: number;
  segundos: number;
  porEmpresa: number;
  /** Certificadores a los que ahora no se les envía ni se les consulta. */
  pausados: readonly string[];
}

/** El trabajo de todas las empresas. Corre fuera de toda unidad de trabajo. */
export interface ColaDeSolicitudes {
  /** Los turnos vencidos: lo que se estaba enviando queda incierto. */
  vencer(): Promise<void>;
  tomar(cupo: CupoDeToma): Promise<Tomada[]>;
}

export type CambiosDelEnvio = Partial<
  Omit<Solicitud, 'id' | 'estado' | 'entregadaAlDuenoEn' | 'motivoDeRevision'> & {
    estado: EstadoDeSolicitud;
    motivoDeRevision: Solicitud['motivoDeRevision'];
    entregadaAlDuenoEn: Date;
    errorDeEntrega: string | null;
    codigoDeErrorDeEntrega: string | null;
    proximoIntentoEn: Date;
    motivoDeLaSat: string;
    aceptacion: string;
    autoaprobada: boolean;
    /** La constancia con que una persona confirmó una anulación. */
    pdfArchivoId: string;
    /** Deja el turno. */
    soltar: true;
  }
>;

export interface Intento {
  numero: number;
  accion: 'enviar' | 'consultar' | 'anular';
  empezoEn: Date;
  duracionMs: number;
  resultado: string;
  codigo?: string;
  mensaje?: string;
}

/** Lo que el motor escribe, siempre dentro de una unidad de trabajo de la empresa de la toma. */
export interface RepositorioDelEnvio {
  buscar(id: string): Promise<Solicitud | null>;
  contenido(tomada: Tomada): Promise<ContenidoDeSolicitud | null>;
  /** La última respuesta guardada, tal como llegó. */
  respuesta(tomada: Tomada): Promise<Buffer | null>;
  guardarRespuesta(tomada: Tomada, bytes: Buffer): Promise<void>;
  liberarRespuestas(tomada: Tomada): Promise<void>;
  /**
   * Le pone el número que sigue en la solicitud. Si falla, no daña la unidad de trabajo en curso.
   */
  registrarIntento(solicitudId: string, intento: Omit<Intento, 'numero'>): Promise<void>;
  /** `false` si el turno ya no es de quien escribe. */
  cambiar(tomada: Tomada, cambios: CambiosDelEnvio): Promise<boolean>;
  marcarAnulada(solicitudId: string, anuladoEn: Date): Promise<void>;
}
