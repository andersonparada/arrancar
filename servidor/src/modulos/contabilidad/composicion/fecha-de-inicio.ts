import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderFechaDeInicio } from '../aplicacion/casos-uso/inicio/responder-fecha-de-inicio.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';

/** Raíz de composición de la respuesta a Cultivos y Activos fijos: desde cuándo lleva la empresa su contabilidad (`contabilidad.fecha_de_inicio`); sin rutas propias. */
export function respuestaDeFechaDeInicio(): FastifyPluginAsync {
  const responder = new ResponderFechaDeInicio({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    inicios: new RepositorioIniciosDrizzle(),
  });
  mediador.responder('contabilidad', 'contabilidad.fecha_de_inicio', (_datos, operador) =>
    responder.ejecutar(operador),
  );
  return async () => {};
}
