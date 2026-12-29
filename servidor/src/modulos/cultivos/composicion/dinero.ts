import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  siembrasConDinero,
  veTodasLasLocalidades,
} from '../infraestructura/persistencia/siembras-para-dinero.drizzle.js';

const VER_COSTOS = 'cultivos.costos.ver';

/** Cultivos dice a «Dinero por mes» lo que cada siembra piensa gastar; no se suma a nada. Sin rutas propias. */
export function respuestaDeDineroDeCultivos(): FastifyPluginAsync {
  mediador.responder('cultivos', 'presupuestos.dinero', async ({ hoy, permisos }, operador) => {
    if (!permisos.has(VER_COSTOS)) return null;
    return {
      titulo: 'Sus siembras',
      permisoDeDetalle: VER_COSTOS,
      siembras: await siembrasConDinero(`${hoy.slice(0, 7)}-01`),
      incompleto: !veTodasLasLocalidades(operador.recursosAlcanceTotal),
    };
  });
  return async () => {};
}
