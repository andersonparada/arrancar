import type { FastifyInstance, FastifyRequest, preHandlerAsyncHookHandler, RouteOptions } from 'fastify';
import type { PeticionDeSoporte } from '../aplicacion/rastro-de-soporte.js';
import { proteccionDe } from './guardias.js';
import { peticionDeSoporte, rastroDeSoporte } from './peticion-de-soporte.js';

interface Intento {
  id: string;
  peticion: PeticionDeSoporte;
}

const intentos = new WeakMap<FastifyRequest, Intento>();
const anotadores = new WeakSet<object>();

/** Si ese `preHandler` es el que anota el intento; la usa la prueba que recorre las rutas. */
export const anotaElIntento = (manejador: object): boolean => anotadores.has(manejador);

/** Corre después de todas las guardias de la ruta: solo llega aquí lo que de verdad se va a ejecutar. */
function anotarIntento(permisos: string[]): preHandlerAsyncHookHandler {
  return async (solicitud) => {
    if (!solicitud.contexto?.usuario.esSuperacceso) return;
    if (solicitud.method === 'GET' || solicitud.method === 'HEAD') return;
    const peticion = peticionDeSoporte(solicitud, permisos);
    intentos.set(solicitud, { id: await rastroDeSoporte().intento(peticion), peticion });
  };
}

function agregarAlFinal(ruta: RouteOptions): void {
  const guardias = [ruta.preHandler ?? []].flat() as preHandlerAsyncHookHandler[];
  const permisos = guardias.flatMap((guardia) => proteccionDe(guardia)?.permiso ?? []);
  const anotador = anotarIntento(permisos);
  anotadores.add(anotador);
  ruta.preHandler = [...guardias, anotador];
}

/** La operación ya se hizo: si el resultado no se puede anotar, queda el intento y el error en el registro. */
async function anotarResultado(solicitud: FastifyRequest, estado: number): Promise<void> {
  const intento = intentos.get(solicitud);
  if (!intento) return;
  intentos.delete(solicitud);
  try {
    await rastroDeSoporte().resultado(intento.peticion, { intentoId: intento.id, estado });
  } catch (error) {
    solicitud.log.error({ err: error }, 'No se anotó el resultado de una escritura de soporte');
  }
}

/**
 * Deja rastro de cada escritura de soporte en las rutas que se registren después en este ámbito (SOP-1b), incluidas las
 * `soloSuperacceso` y las que no piden permiso. Se anota antes de responder, para que quien recibe la respuesta ya lo vea.
 */
export function rastrearEscrituras(app: FastifyInstance): void {
  app.addHook('onRoute', agregarAlFinal);
  app.addHook('onSend', async (solicitud, respuesta, carga) => {
    await anotarResultado(solicitud, respuesta.statusCode);
    return carga;
  });
}
