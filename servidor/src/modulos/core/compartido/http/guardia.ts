import type { FastifyReply, FastifyRequest } from 'fastify';

/**
 * Eslabón de la cadena de verificación de una petición (patrón Chain of Responsibility).
 * Cada guardia valida una sola condición y, si se cumple, pasa al siguiente eslabón;
 * si no, corta la cadena lanzando un error.
 */
export abstract class Guardia {
  private siguiente: Guardia | null = null;

  /** Enlaza el siguiente eslabón y lo devuelve para poder encadenar llamadas. */
  enlazar(siguiente: Guardia): Guardia {
    this.siguiente = siguiente;
    return siguiente;
  }

  async manejar(solicitud: FastifyRequest, respuesta: FastifyReply): Promise<void> {
    await this.verificar(solicitud, respuesta);
    await this.siguiente?.manejar(solicitud, respuesta);
  }

  protected abstract verificar(solicitud: FastifyRequest, respuesta: FastifyReply): Promise<void>;
}
