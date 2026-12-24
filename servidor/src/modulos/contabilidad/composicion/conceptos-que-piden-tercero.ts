import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderConceptosQuePidenTercero } from '../aplicacion/casos-uso/enlaces/responder-conceptos-que-piden-tercero.js';
import { EnlacesDeConceptosDrizzle } from '../infraestructura/persistencia/enlaces-de-conceptos.drizzle.js';

/** Raíz de composición de la respuesta a Bancos (`contabilidad.conceptos_que_piden_tercero`); sin rutas propias. */
export function respuestaDeConceptosQuePidenTercero(): FastifyPluginAsync {
  const responder = new ResponderConceptosQuePidenTercero({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    enlaces: new EnlacesDeConceptosDrizzle(),
  });
  mediador.responder('contabilidad', 'contabilidad.conceptos_que_piden_tercero', (datos, operador) =>
    responder.ejecutar(operador, datos),
  );
  return async () => {};
}
