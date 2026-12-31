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
  /** La que la SAT rechazó y ya tiene pedida su sustituta. */
  sustituida?: boolean;
  /** Rechazada que ya se corrigió o cuya venta se anuló. */
  atendida?: boolean;
  solicitadaPor: string;
  conexion: string;
  recursoDueno?: string | null;
  /** La venta de la que es: con su nombre si quien mira la ve; `null` en una prueba o con su módulo apagado. */
  documento?: { visible: true; id: string; referencia: string } | { visible: false } | null;
  /** Lo que el servidor deja hacer con ella. */
  puede: {
    reintentar: boolean;
    /** No va a salir sola: primero hay que reanudar la conexión. */
    esperaReanudar: boolean;
    reenviarDesde: string | null;
    subirXml: boolean;
    /** «Sí se anuló», con la constancia. */
    confirmarAnulacion?: boolean;
    verConstancia?: boolean;
    /** Certificada con el mes ya declarado: se registra en su mes, con motivo. */
    registrarEnSuMes?: boolean;
    /** Anotar lo que se vio en la Agencia Virtual: la aceptó o la rechazó. */
    marcarAceptacion?: boolean;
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

export interface CruceConLaSat {
  aceptadas: number;
  porRevisar: { solicitudId: string; documento: string; motivo: string }[];
}

export type RespuestaDeLaSat = { aceptacion: 'aceptada' } | { aceptacion: 'rechazada'; motivo: string };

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

  confirmarAnulacion(id: string, datos: { constancia: string; nombre: string; motivo: string | null }) {
    return this.http.crear<void>(`${RUTA}/${id}/confirmar-anulacion`, datos);
  }

  descargarConstancia(id: string) {
    return this.http.descargar(`${RUTA}/${id}/constancia`);
  }

  registrarEnSuMes(id: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/${id}/registrar-en-su-mes`, { motivo });
  }

  cruzarConLaSat() {
    return this.http.crear<CruceConLaSat>('/facturacion-fel/aceptacion/cruzar', {});
  }

  marcarAceptacion(id: string, respuesta: RespuestaDeLaSat) {
    return this.http.crear<void>(`${RUTA}/${id}/aceptacion`, respuesta);
  }

  aviso() {
    return this.http.obtener<{ aviso: AvisoDeFacturas | null }>('/facturacion-fel/aviso');
  }
}

export const apiSolicitudes = new ApiSolicitudes(clienteHttp);
