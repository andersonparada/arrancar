import type { FastifyReply } from 'fastify';
import type { DocumentoAdjuntoAbierto } from '../aplicacion/documento-adjunto.js';

/** Nombre que se manda tal cual: letras, dígitos, punto, guion y guion bajo. */
const NOMBRE_SEGURO = /^[A-Za-z0-9._-]+$/;

/** Codifica un texto como valor de `filename*` (RFC 5987 / 8187): todo lo que no es «attr-char» va en %XX de UTF-8. */
function codificarRfc5987(texto: string): string {
  return encodeURIComponent(texto).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Lo que va después de `inline;` o `attachment;`. Un nombre seguro va solo; uno con otros caracteres suma `filename*` y un respaldo ASCII. */
export function disposicionDeNombre(nombre: string): string {
  if (NOMBRE_SEGURO.test(nombre)) return `filename="${nombre}"`;
  const respaldo = nombre.replace(/[^A-Za-z0-9._-]/g, '_');
  return `filename="${respaldo}"; filename*=UTF-8''${codificarRfc5987(nombre)}`;
}

/** Suma `sandbox` a la política que el servidor ya puso (la de helmet), sin quitarle nada. */
function conSandbox(respuesta: FastifyReply): string {
  const actual = respuesta.getHeader('content-security-policy');
  return typeof actual === 'string' && actual ? `${actual}; sandbox` : 'sandbox';
}

/** Se abren en el navegador; lo demás (un XML puede traer estilos y enlaces) solo se descarga. */
const SE_MUESTRAN = ['application/pdf', 'image/webp'];

const modoDe = (tipoMime: string) => (SE_MUESTRAN.includes(tipoMime) ? 'inline' : 'attachment');

/**
 * El archivo se muestra en el navegador, sin guardarse en caché y con un nombre que arma el servidor (con `filename*`
 * si trajera caracteres que no son seguros en una cabecera). Lo que no es PDF se sirve además con `sandbox`; los PDF no,
 * porque el visor del navegador no abre un PDF en un documento aislado (qpdf ya les quitó scripts y acciones).
 * `X-Content-Type-Options: nosniff` lo pone el servidor para todas las respuestas.
 */
export function enviarDocumento(respuesta: FastifyReply, archivo: DocumentoAdjuntoAbierto) {
  if (archivo.tipoMime !== 'application/pdf') respuesta.header('Content-Security-Policy', conSandbox(respuesta));
  return respuesta
    .header('Content-Type', archivo.tipoMime)
    .header('Content-Disposition', `${modoDe(archivo.tipoMime)}; ${disposicionDeNombre(archivo.nombre)}`)
    .header('Cache-Control', 'private, no-store')
    .send(archivo.contenido);
}
