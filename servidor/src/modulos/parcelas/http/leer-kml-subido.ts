import type { FastifyRequest } from 'fastify';
import { TOPES_DE_XML } from '../../core/compartido/dominio/xml/filtro-de-xml.js';
import { leerUnSoloArchivo, traducirErrorDeMultipart } from '../../core/compartido/http/lectura-de-multipart.js';
import { FaltaElKml, KmlDemasiadoGrande } from '../dominio/dibujo/errores-de-archivo.js';

/** El único archivo de la solicitud, con el tope de 1 MB del filtro de XML. */
export async function leerKmlSubido(solicitud: FastifyRequest): Promise<{ nombre: string; contenido: Buffer }> {
  const archivo = await leerUnSoloArchivo(solicitud, TOPES_DE_XML.bytes).catch((error: NodeJS.ErrnoException) => {
    throw error.code === 'FST_REQ_FILE_TOO_LARGE' ? new KmlDemasiadoGrande() : traducirErrorDeMultipart(error);
  });
  if (!archivo) throw new FaltaElKml();
  if (archivo.truncado) throw new KmlDemasiadoGrande();
  return { nombre: archivo.nombre, contenido: archivo.contenido };
}
