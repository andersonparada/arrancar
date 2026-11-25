import type { FastifyReply } from 'fastify';
import type { DocumentoAdjuntoAbierto } from '../aplicacion/documento-adjunto.js';

/** El archivo se muestra en el navegador, sin guardarse en caché y con un nombre que arma el servidor. */
export function enviarDocumento(respuesta: FastifyReply, archivo: DocumentoAdjuntoAbierto) {
  return respuesta
    .header('Content-Type', archivo.tipoMime)
    .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
    .header('Cache-Control', 'private, no-store')
    .send(archivo.contenido);
}
