import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { pagosDePlanilla, planillasAprobadas } from '../infraestructura/persistencia/dinero-de-planilla.drizzle.js';
import { veLaEmpresaEntera } from '../infraestructura/persistencia/reportes.sql.js';

/** Planilla dice a «Dinero por mes» lo que falta pagar y lo ya devengado; sin rutas propias. */
export function respuestaDeDineroDePlanilla(): FastifyPluginAsync {
  mediador.responder('planilla', 'presupuestos.dinero', async ({ desde }) => ({
    titulo: 'Planilla',
    permisoDeDetalle: 'planilla.montos.ver',
    pagos: await pagosDePlanilla(),
    hechos: await planillasAprobadas(desde),
    incompleto: !(await veLaEmpresaEntera()),
  }));
  return async () => {};
}
