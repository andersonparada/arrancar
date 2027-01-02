import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ConceptosConOtraCuentaDrizzle } from '../infraestructura/persistencia/conceptos-con-otra-cuenta.drizzle.js';

/** La respuesta a `contabilidad.conceptos_con_otra_cuenta` (VISTA-96-C); sin rutas propias. */
export function respuestaDeConceptosConOtraCuenta(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const consultas = new ConceptosConOtraCuentaDrizzle();
  mediador.responder('contabilidad', 'contabilidad.conceptos_con_otra_cuenta', ({ ventaId, conceptoIds }, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => ({ conceptoIds: await consultas.leer(ventaId, conceptoIds) })),
  );
  return async () => {};
}
