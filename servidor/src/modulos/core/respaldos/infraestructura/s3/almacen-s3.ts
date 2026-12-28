import { createHash } from 'node:crypto';
import type {
  AlmacenDeObjetos,
  AlmacenParaLeer,
  ObjetoDelDestino,
  SubidaPorPartes,
} from '../../aplicacion/puertos/almacen-de-objetos.js';
import { FalloDeSubida } from '../../dominio/fallo-de-subida.js';
import { elementoXml, falloDeRespuesta, type ClienteS3 } from './cliente-s3.js';

/** En las respuestas XML las comillas llegan escritas de varias formas según el proveedor. */
const sinComillas = (etiqueta: string): string => etiqueta.replace(/&quot;|&#34;|&#x22;|"/g, '');

/** El proveedor rechaza el cuerpo si no le llega tal cual (y los buckets con bloqueo de objetos lo exigen). */
const conMd5 = (datos: Buffer) => ({ 'content-md5': createHash('md5').update(datos).digest('base64') });

function etiquetaDe(respuesta: Response): string {
  return sinComillas(respuesta.headers.get('etag') ?? '');
}

/** Almacenamiento compatible con S3: sin nada propio de un proveedor. */
export class AlmacenS3 implements AlmacenDeObjetos, AlmacenParaLeer {
  constructor(private readonly cliente: ClienteS3) {}

  async subir(clave: string, datos: Buffer): Promise<string> {
    const peticion = { metodo: 'PUT', clave, cuerpo: datos, cabeceras: conMd5(datos) } as const;
    return etiquetaDe(await this.cliente.pedir(peticion));
  }

  async empezar(clave: string): Promise<SubidaPorPartes> {
    const respuesta = await this.cliente.pedir({ metodo: 'POST', clave, consulta: { uploads: '' } });
    const id = elementoXml(await respuesta.text(), 'UploadId');
    if (!id) throw new FalloDeSubida('rechazo', 'El destino no empezó la subida por partes.');
    return { clave, id };
  }

  async subirParte({ clave, id }: SubidaPorPartes, numero: number, datos: Buffer): Promise<string> {
    const consulta = { partNumber: String(numero), uploadId: id };
    const peticion = { metodo: 'PUT', clave, consulta, cuerpo: datos, cabeceras: conMd5(datos) } as const;
    return etiquetaDe(await this.cliente.pedir(peticion));
  }

  async completar({ clave, id }: SubidaPorPartes, etiquetas: string[]): Promise<string> {
    const partes = etiquetas.map((e, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>"${e}"</ETag></Part>`);
    const cuerpo = Buffer.from(`<CompleteMultipartUpload>${partes.join('')}</CompleteMultipartUpload>`);
    const respuesta = await this.cliente.pedir({ metodo: 'POST', clave, consulta: { uploadId: id }, cuerpo });
    const xml = await respuesta.text();
    const final = elementoXml(xml, 'ETag');
    // S3 puede responder 200 con un error dentro.
    if (!final) throw falloDeRespuesta(respuesta.status, xml);
    return sinComillas(final);
  }

  async listar(prefijo: string): Promise<ObjetoDelDestino[]> {
    const objetos: ObjetoDelDestino[] = [];
    let desde: string | null = null;
    do {
      const consulta: Record<string, string> = { 'list-type': '2', prefix: prefijo };
      if (desde) consulta['continuation-token'] = desde;
      const xml: string = await (await this.cliente.pedir({ metodo: 'GET', clave: '', consulta })).text();
      for (const [bloque] of xml.matchAll(/<Contents>.*?<\/Contents>/gs)) {
        objetos.push({ clave: elementoXml(bloque, 'Key') ?? '', bytes: Number(elementoXml(bloque, 'Size')) });
      }
      desde = elementoXml(xml, 'NextContinuationToken');
    } while (desde);
    return objetos;
  }

  async leer(clave: string, desde: number): Promise<AsyncIterable<Uint8Array>> {
    const cabeceras: Record<string, string> = desde > 0 ? { range: `bytes=${desde}-` } : {};
    const respuesta = await this.cliente.pedir({ metodo: 'GET', clave, cabeceras });
    // Sin `206`, el proveedor mandó el archivo entero y agregarlo lo dañaría.
    if (desde > 0 && respuesta.status !== 206) throw new FalloDeSubida('rechazo', 'No se pudo seguir la descarga.');
    return respuesta.body as unknown as AsyncIterable<Uint8Array>;
  }

  /** Solo para comprobar que la credencial del servidor no puede. */
  async borrar(clave: string): Promise<void> {
    await this.cliente.pedir({ metodo: 'DELETE', clave });
  }
}
