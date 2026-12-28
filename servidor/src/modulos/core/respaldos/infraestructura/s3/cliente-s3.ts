import { FalloDeSubida, type MotivoDeSubida } from '../../dominio/fallo-de-subida.js';
import { codificar, consultaDe, firmar, type CredencialS3 } from './firma-s3.js';
import { PlazoPorInactividad } from './plazo-por-inactividad.js';

export interface DestinoS3 {
  url: string;
  bucket: string;
  /** `ruta`: `servidor/bucket/clave`; `dominio`: `bucket.servidor/clave`. */
  estilo: 'ruta' | 'dominio';
  credencial: CredencialS3;
}

export interface PeticionS3 {
  metodo: 'GET' | 'PUT' | 'POST' | 'DELETE';
  /** Vacía para preguntar por el bucket. */
  clave: string;
  consulta?: Record<string, string>;
  cabeceras?: Record<string, string>;
  cuerpo?: Buffer;
}

export interface PlazosS3 {
  /** Para toda la petición. */
  peticion: number;
  /** Para una descarga: lo más que se espera sin recibir nada. */
  inactividad: number;
}

/** Una parte de 16 MiB a 30 KB/s tarda unos 9 minutos. */
const PLAZOS: PlazosS3 = { peticion: 15 * 60_000, inactividad: 2 * 60_000 };

export interface Descarga {
  estado: number;
  contenido: AsyncIterable<Uint8Array>;
}

const POR_CODIGO: Record<string, MotivoDeSubida> = {
  RequestTimeTooSkewed: 'reloj',
  NoSuchUpload: 'vencida',
  NoSuchBucket: 'configuracion',
  BadDigest: 'comprobacion',
};

export const elementoXml = (xml: string, nombre: string): string | null =>
  new RegExp(`<${nombre}>([^<]*)</${nombre}>`).exec(xml)?.[1] ?? null;

/** El fallo que describe la respuesta. El mensaje lleva el código del proveedor, nunca la credencial. */
export function falloDeRespuesta(estado: number, cuerpo: string): FalloDeSubida {
  const codigo = elementoXml(cuerpo, 'Code') ?? '';
  const porEstado = estado === 401 || estado === 403 ? 'credencial' : estado >= 500 ? 'red' : 'rechazo';
  return new FalloDeSubida(POR_CODIGO[codigo] ?? porEstado, `El destino respondió ${estado} ${codigo}`.trim());
}

/** Peticiones firmadas a un bucket. Solo devuelve respuestas correctas: lo demás sale como `FalloDeSubida`. */
export class ClienteS3 {
  constructor(
    private readonly destino: DestinoS3,
    private readonly plazos: PlazosS3 = PLAZOS,
  ) {}

  private urlDe({ clave, consulta = {} }: PeticionS3): URL {
    const url = new URL(this.destino.url);
    const enDominio = this.destino.estilo === 'dominio';
    if (enDominio) url.hostname = `${this.destino.bucket}.${url.hostname}`;
    const base = url.pathname.replace(/\/$/, '');
    const partes = [...(enDominio ? [] : [this.destino.bucket]), ...(clave ? clave.split('/') : [])];
    url.pathname = `${base}/${partes.map(codificar).join('/')}`;
    url.search = consultaDe(consulta);
    return url;
  }

  pedir(peticion: PeticionS3): Promise<Response> {
    return this.responder(peticion, AbortSignal.timeout(this.plazos.peticion));
  }

  /** Un `GET` que puede durar horas: el cuerpo se lee mientras siga llegando. */
  async bajar(peticion: PeticionS3): Promise<Descarga> {
    const plazo = new PlazoPorInactividad(this.plazos.inactividad);
    const respuesta = await plazo.esperar(this.responder(peticion, plazo.senal));
    return { estado: respuesta.status, contenido: plazo.trozos(respuesta.body as ReadableStream<Uint8Array>) };
  }

  private async responder(peticion: PeticionS3, signal: AbortSignal): Promise<Response> {
    const { metodo, cabeceras = {}, cuerpo = Buffer.alloc(0) } = peticion;
    const url = this.urlDe(peticion);
    const firmadas = firmar({ metodo, url, cabeceras, cuerpo, fecha: new Date() }, this.destino.credencial);
    const respuesta = await this.enviar(url, {
      method: metodo,
      headers: firmadas,
      body: cuerpo.length > 0 ? new Uint8Array(cuerpo) : null,
      signal,
    });
    if (!respuesta.ok) throw falloDeRespuesta(respuesta.status, await respuesta.text().catch(() => ''));
    return respuesta;
  }

  private async enviar(url: URL, opciones: RequestInit): Promise<Response> {
    try {
      return await fetch(url, { ...opciones, redirect: 'manual' });
    } catch (error) {
      const causa = (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).name;
      throw new FalloDeSubida('red', `No se llegó al destino (${causa})`);
    }
  }
}
