import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderEstadoDeLaFecha } from '../aplicacion/casos-uso/cierre/responder-estado-de-la-fecha.js';
import { CalendarioContableDrizzle } from '../infraestructura/persistencia/calendario-contable.drizzle.js';

/**
 * Raíz de composición de la respuesta a Bancos y al Libro de compras: si el mes de una fecha ya cerró
 * (`contabilidad.estado_de_la_fecha`); sin rutas propias.
 */
export function respuestaDeEstadoDeLaFecha(): FastifyPluginAsync {
  const responder = new ResponderEstadoDeLaFecha({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    calendario: new CalendarioContableDrizzle(),
  });
  mediador.responder('contabilidad', 'contabilidad.estado_de_la_fecha', (datos, operador) =>
    responder.ejecutar(operador, datos),
  );
  return async () => {};
}
