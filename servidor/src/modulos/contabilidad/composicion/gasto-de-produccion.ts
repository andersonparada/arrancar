import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/produccion-reportes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { costosDeProduccionDelMes } from '../infraestructura/persistencia/costos-de-produccion-del-mes.js';

/** Raíz de composición de la respuesta a Producción: el gasto del mes contra lo pasado a los lotes; sin rutas propias. */
export function respuestaDelGastoDeProduccion(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  mediador.responder('contabilidad', 'produccion.gasto_del_mes', ({ anio, mes }, operador) =>
    unidadDeTrabajo.ejecutar(operador, () => costosDeProduccionDelMes({ ejercicio: anio, mes })),
  );
  return async () => {};
}
