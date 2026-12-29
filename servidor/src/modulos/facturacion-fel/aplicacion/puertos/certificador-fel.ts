import type { AnulacionNeutral, DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import type { Secreto } from '../../../core/secretos/dominio/secreto.js';

/** Lo que cambia de un certificador a otro: la pantalla y el motor se acomodan a esto. */
export interface CapacidadesDelCertificador {
  consultaPorReferencia: boolean;
  informaAceptacion: boolean;
  consultaReceptor: boolean;
  pdf: boolean;
  alRepetirReferencia: 'devuelve_el_original' | 'error' | 'desconocido';
  separaAmbientes: 'por_direccion' | 'por_credencial' | 'desconocido';
  tiposDte: readonly string[];
  /** `false` hasta cotejar su manual y pasar las pruebas con sus credenciales. */
  aprobadoParaOperacion: boolean;
}

export interface CampoDeCredencial {
  campo: string;
  etiqueta: string;
  ayuda: string;
  secreto: boolean;
}

export type AmbienteFel = 'pruebas' | 'operacion';

export interface AccesoFel {
  ambiente: AmbienteFel;
  nitDelEmisor: string;
  credenciales: Readonly<Record<string, Secreto>>;
  tiempoMaximoMs: number;
}

/** Lo común ya armó el XML; `documento` va para quien deba traducirlo. */
export interface EnvioFel {
  referencia: string;
  xml: string;
  documento: DocumentoNeutral | AnulacionNeutral;
}

export interface Certificado {
  resultado: 'certificado';
  /** Pueden faltar si el certificador dice que certificó y no se le entiende el resto. */
  autorizacion: string | null;
  serie: string | null;
  numero: string | null;
  xml: Buffer | null;
  respuesta: Buffer;
}

export interface Negado {
  resultado: 'rechazado' | 'credenciales_invalidas';
  codigo: string;
  /** Ya depurado: sin credenciales ni caracteres de control, y corto. */
  mensaje: string;
  respuesta: Buffer;
}

/** Seguro que no le llegó: se puede repetir. */
export interface NoLlego {
  resultado: 'no_llego';
  motivo: string;
}

/** Puede haber certificado: antes de repetir hay que preguntar. */
export interface Incierto {
  resultado: 'incierto';
  motivo: string;
  respuesta: Buffer | null;
  reintentarEnSegundos: number | null;
}

export type ResultadoDelEnvio = Certificado | Negado | NoLlego | Incierto;

export type ResultadoDeLaConsulta =
  ResultadoDelEnvio | { resultado: 'no_existe' } | { resultado: 'rechazado_por_la_sat' };

export interface ResultadoDeLaPrueba {
  correcta: boolean;
  mensaje: string;
}

export interface ReceptorConsultado {
  identificacion: string;
  nombre: string;
}

export interface CertificadorFel {
  readonly clave: string;
  readonly nombre: string;
  readonly capacidades: CapacidadesDelCertificador;
  readonly credenciales: readonly CampoDeCredencial[];
  emitir(envio: EnvioFel, acceso: AccesoFel): Promise<ResultadoDelEnvio>;
  consultar(referencia: string, acceso: AccesoFel): Promise<ResultadoDeLaConsulta>;
  anular(envio: EnvioFel, acceso: AccesoFel): Promise<ResultadoDelEnvio>;
  /** Vuelve a leer una respuesta guardada; `null` si no dice que certificó. */
  leerCertificado(respuesta: Buffer): Partial<Omit<Certificado, 'resultado' | 'respuesta'>> | null;
  descargarPdf(autorizacion: string, acceso: AccesoFel): Promise<Uint8Array | null>;
  consultarReceptor(identificacion: string, acceso: AccesoFel): Promise<ReceptorConsultado | null>;
  probarConexion(acceso: AccesoFel): Promise<ResultadoDeLaPrueba>;
}
