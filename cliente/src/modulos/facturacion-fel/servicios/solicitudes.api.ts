import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeSolicitud =
  'pendiente' | 'enviando' | 'incierta' | 'recibida' | 'en_revision' | 'certificada' | 'rechazada' | 'cancelada';

export type QuienPuedeResolver = 'usted' | 'usted_con_motivo' | 'otra_persona' | 'no_es_soporte';

/** Una fila de la bandeja: nunca trae el cliente ni el monto. */
export interface Solicitud {
  id: string;
  operacion: 'emitir' | 'anular';
  clase: 'documento' | 'prueba';
  tipoDte: string;
  estado: EstadoDeSolicitud;
  motivoDeRevision: 'sin_respuesta' | 'no_coincide' | 'ilegible' | null;
  camposConDiferencias: string[] | null;
  autorizacion: string | null;
  serie: string | null;
  numero: string | null;
  codigoDeRechazo: string | null;
  motivoDeRechazo: string | null;
  captura: 'automatica' | 'manual';
  aceptacion: string | null;
  autoaprobada: boolean;
  esDePractica: boolean;
  emitidoEn: string;
  creadoEn: string;
  proximoIntentoEn: string;
  errorDeEntrega: string | null;
  motivoDeLaSat: string | null;
  solicitadaPor: string;
  conexion: string;
  /** Lo que el servidor deja hacer con ella. */
  puede: {
    reintentar: boolean;
    /** No va a salir sola: primero hay que reanudar la conexión. */
    esperaReanudar: boolean;
    reenviarDesde: string | null;
    subirXml: boolean;
    resolver: QuienPuedeResolver | null;
  };
}

export interface Intento {
  numero: number;
  accion: 'enviar' | 'consultar' | 'anular';
  empezoEn: string;
  resultado: string;
  mensaje?: string;
}

export type SolicitudConHistorial = Solicitud & { historial: Intento[] };

export interface AvisoDeFacturas {
  desde: string;
  causa: 'credencial' | 'restauracion' | 'nit' | 'a_mano' | 'demora' | 'revision';
  pendientes: number;
  porRevisar: number;
}

export interface ListaDeSolicitudes {
  solicitudes: Solicitud[];
  /** Quedaron terminadas sin enseñar; lo pendiente llega siempre completo. */
  hayMasTerminadas: boolean;
}

const RUTA = '/facturacion-fel/solicitudes';

export class ApiSolicitudes {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<ListaDeSolicitudes>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<SolicitudConHistorial>(`${RUTA}/${id}`);
  }

  reintentar(id: string) {
    return this.http.crear<void>(`${RUTA}/${id}/reintentar`, {});
  }

  reenviar(id: string, motivo: string | null) {
    return this.http.crear<void>(`${RUTA}/${id}/reenviar`, { motivo });
  }

  subirXml(id: string, datos: { xml: string; motivo: string | null }) {
    return this.http.crear<void>(`${RUTA}/${id}/xml`, datos);
  }

  aviso() {
    return this.http.obtener<{ aviso: AvisoDeFacturas | null }>('/facturacion-fel/aviso');
  }
}

export const apiSolicitudes = new ApiSolicitudes(clienteHttp);
