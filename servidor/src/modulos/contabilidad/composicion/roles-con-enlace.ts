import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderRolesConEnlace } from '../aplicacion/casos-uso/enlaces/responder-roles-con-enlace.js';
import { ResolutorDeEnlacesDrizzle } from '../infraestructura/persistencia/resolutor-de-enlaces.drizzle.js';

/** Raíz de composición de la respuesta a Cultivos: qué roles tienen enlace (`contabilidad.roles_con_enlace`); sin rutas propias. */
export function respuestaDeRolesConEnlace(): FastifyPluginAsync {
  const responder = new ResponderRolesConEnlace({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    enlaces: new ResolutorDeEnlacesDrizzle(),
  });
  mediador.responder('contabilidad', 'contabilidad.roles_con_enlace', (datos, operador) =>
    responder.ejecutar(operador, datos),
  );
  return async () => {};
}
