import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { usaTurnosDeCaja } from '../infraestructura/persistencia/usa-turnos-de-caja.consulta.js';

/** Con cajas de turno, la cuenta de esa caja hace falta desde la primera venta (`contabilidad.roles_en_uso`). */
export function respuestaDeRolesEnUsoComponida(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  mediador.responder('cuentas-por-cobrar', 'contabilidad.roles_en_uso', async (_datos, operador) =>
    (await unidadDeTrabajo.ejecutar(operador, usaTurnosDeCaja)) ? ['caja_de_ventas'] : null,
  );
  return async () => {};
}
