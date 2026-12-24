import { primerNumeroMalEscrito } from '../utilidades/numeros-mal-escritos';

export interface ErrorCampo {
  campo: string;
  mensaje: string;
}

/** Error devuelto por la API con el formato `{ error: { codigo, mensaje, detalles } }`. */
export class ErrorApi extends Error {
  readonly codigo: string;
  readonly detalles: unknown;

  constructor(
    readonly estado: number,
    { codigo, mensaje, detalles }: { codigo: string; mensaje: string; detalles?: unknown },
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.codigo = codigo;
    this.detalles = detalles;
  }

  /** Errores de validación por campo, si la API los envió. */
  get erroresCampos(): ErrorCampo[] {
    return Array.isArray(this.detalles) ? (this.detalles as ErrorCampo[]) : [];
  }

  /** El campo que señala un error que no es de validación (`detalles: { campo }`), si lo hay. */
  get campoDelConflicto(): string | null {
    const campo = (this.detalles as { campo?: unknown } | null | undefined)?.campo;
    return typeof campo === 'string' ? campo : null;
  }
}

export type Consulta = Record<string, string | number | boolean | undefined | null>;

/** Un archivo que mandó el servidor, listo para guardar. */
export interface ArchivoDescargado {
  contenido: Blob;
  nombre: string;
}

interface Peticion {
  metodo: string;
  ruta: string;
  consulta?: Consulta;
  cuerpo?: unknown;
  /** Se corta a los tantos milisegundos, como si no hubiera señal. */
  limiteMs?: number;
  /**
   * Solo para lo que no queda en firme (un borrador que ya manda vacío lo que no entiende): se envía aunque haya una
   * casilla mal escrita, para no perder lo demás.
   */
  admiteNumerosMalEscritos?: boolean;
}

/** Para lo que no puede quedarse esperando con mala señal. */
export type OpcionesDeEnvio = Pick<Peticion, 'limiteMs' | 'admiteNumerosMalEscritos'>;

const sinConexion = () =>
  new ErrorApi(0, { codigo: 'sin_conexion', mensaje: 'No hay conexión con el servidor. Revise su internet.' });

interface CuerpoDeError {
  error?: { codigo?: string; mensaje?: string; detalles?: unknown };
}

/** Con un número mal escrito a la vista no se envía nada: podía guardarse como cero o vacío. */
function impedirNumeroMalEscrito(): void {
  const mensaje = primerNumeroMalEscrito();
  if (mensaje) throw new ErrorApi(400, { codigo: 'numero_mal_escrito', mensaje });
}

/** Habla con la API del servidor; todas las rutas son relativas a `/api`. */
export class ClienteHttp {
  private alPerderSesion: () => void = () => {};

  constructor(private readonly base = '/api') {}

  /** Qué hacer cuando la API responde 401 (normalmente, volver al inicio de sesión). */
  alPerderLaSesion(oyente: () => void): void {
    this.alPerderSesion = oyente;
  }

  obtener<T>(ruta: string, consulta?: Consulta): Promise<T> {
    return this.enviar<T>({ metodo: 'GET', ruta, consulta });
  }

  crear<T>(ruta: string, cuerpo?: unknown, opciones?: OpcionesDeEnvio): Promise<T> {
    return this.enviar<T>({ metodo: 'POST', ruta, cuerpo, ...opciones });
  }

  reemplazar<T>(ruta: string, cuerpo?: unknown, opciones?: OpcionesDeEnvio): Promise<T> {
    return this.enviar<T>({ metodo: 'PUT', ruta, cuerpo, ...opciones });
  }

  modificar<T>(ruta: string, cuerpo?: unknown): Promise<T> {
    return this.enviar<T>({ metodo: 'PATCH', ruta, cuerpo });
  }

  /** `cuerpo` es opcional: hay recursos que piden el motivo al eliminar (p. ej. en Bancos). */
  eliminar<T = void>(ruta: string, cuerpo?: unknown): Promise<T> {
    return this.enviar<T>({ metodo: 'DELETE', ruta, cuerpo });
  }

  /** Sube un archivo como `multipart/form-data`. */
  subir<T>(ruta: string, archivo: File, consulta?: Consulta): Promise<T> {
    const formulario = new FormData();
    formulario.append('archivo', archivo);
    return this.enviar<T>({ metodo: 'POST', ruta, consulta, cuerpo: formulario });
  }

  /** Sube un archivo con `PUT`: reemplaza el que ya tenía el recurso (la evidencia de la apertura). */
  subirParaReemplazar<T>(ruta: string, archivo: File): Promise<T> {
    const formulario = new FormData();
    formulario.append('archivo', archivo);
    return this.enviar<T>({ metodo: 'PUT', ruta, cuerpo: formulario });
  }

  /** Baja un archivo (un Excel, por ejemplo) con el nombre que le da el servidor. */
  async descargar(ruta: string, consulta?: Consulta): Promise<ArchivoDescargado> {
    const respuesta = await this.llamar({ metodo: 'GET', ruta, consulta });
    if (!respuesta.ok) {
      throw this.errorDe(respuesta.status, (await respuesta.json().catch(() => null)) as CuerpoDeError | null);
    }
    const nombre = /filename="([^"]+)"/.exec(respuesta.headers.get('Content-Disposition') ?? '')?.[1] ?? 'archivo';
    return { contenido: await respuesta.blob(), nombre };
  }

  private async enviar<T>(peticion: Peticion): Promise<T> {
    if (peticion.metodo !== 'GET' && !peticion.admiteNumerosMalEscritos) impedirNumeroMalEscrito();
    const respuesta = await this.llamar(peticion);
    if (respuesta.status === 204) return undefined as T;
    const datos: unknown = await respuesta.json().catch((error: unknown) => {
      // El límite también corta la lectura: una respuesta a medias no es una respuesta vacía.
      if (error instanceof DOMException) throw sinConexion();
      return null;
    });
    if (!respuesta.ok) throw this.errorDe(respuesta.status, datos as CuerpoDeError | null);
    return datos as T;
  }

  private async llamar({ metodo, ruta, consulta, cuerpo, limiteMs }: Peticion): Promise<Response> {
    const esFormulario = cuerpo instanceof FormData;
    try {
      return await fetch(this.url(ruta, consulta), {
        method: metodo,
        credentials: 'same-origin',
        headers: cuerpo && !esFormulario ? { 'Content-Type': 'application/json' } : undefined,
        body: esFormulario ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined,
        signal: limiteMs ? AbortSignal.timeout(limiteMs) : undefined,
      });
    } catch {
      throw sinConexion();
    }
  }

  private errorDe(estado: number, datos: CuerpoDeError | null): ErrorApi {
    if (estado === 401) this.alPerderSesion();
    const error = datos?.error;
    return new ErrorApi(estado, {
      codigo: error?.codigo ?? 'error',
      mensaje: error?.mensaje ?? 'Ocurrió un error inesperado.',
      detalles: error?.detalles,
    });
  }

  private url(ruta: string, consulta: Consulta = {}): string {
    const parametros = new URLSearchParams();
    for (const [clave, valor] of Object.entries(consulta)) {
      if (valor !== undefined && valor !== null && valor !== '') parametros.set(clave, String(valor));
    }
    const texto = parametros.toString();
    return `${this.base}${ruta}${texto ? `?${texto}` : ''}`;
  }
}

export const clienteHttp = new ClienteHttp();
