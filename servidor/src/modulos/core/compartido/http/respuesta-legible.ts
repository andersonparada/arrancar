import type { FastifyReply, FastifyRequest } from 'fastify';
import { textoLegible } from '../dominio/texto-legible.js';

/** Las listas de una respuesta que traen mensajes para el usuario. */
const LISTAS_DE_MENSAJES = ['avisos', 'errores'] as const;

/** Un mensaje suelto o dentro de un objeto con `mensaje`; lo demás queda igual. */
export function mensajeEnLista(elemento: unknown): unknown {
  if (typeof elemento === 'string') return textoLegible(elemento);
  const { mensaje } = (elemento ?? {}) as { mensaje?: unknown };
  return typeof mensaje === 'string' ? { ...(elemento as object), mensaje: textoLegible(mensaje) } : elemento;
}

function conMensajesLegibles(cuerpo: unknown): unknown {
  if (typeof cuerpo !== 'object' || cuerpo === null) return cuerpo;
  const listas = LISTAS_DE_MENSAJES.filter((clave) => Array.isArray((cuerpo as Record<string, unknown>)[clave]));
  if (!listas.length) return cuerpo;
  const cambios = listas.map((clave) => [clave, (cuerpo as Record<string, unknown[]>)[clave]!.map(mensajeEnLista)]);
  return { ...cuerpo, ...Object.fromEntries(cambios) };
}

/** Los avisos y los problemas de una respuesta correcta salen con sus fechas y cantidades legibles. */
export async function respuestaLegible(_solicitud: FastifyRequest, _respuesta: FastifyReply, cuerpo: unknown) {
  return conMensajesLegibles(cuerpo);
}
