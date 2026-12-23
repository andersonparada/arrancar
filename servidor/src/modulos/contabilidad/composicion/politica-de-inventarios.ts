import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { PoliticasDeContabilizacionEnConfiguracion } from '../infraestructura/politicas-de-contabilizacion-en-configuracion.js';

/** Raíz de composición de la respuesta a Inventarios (`contabilidad.politica_de_inventarios`); sin rutas propias. */
export function respuestaDePoliticaDeInventarios(): FastifyPluginAsync {
  const politicas = new PoliticasDeContabilizacionEnConfiguracion();
  mediador.responder('contabilidad', 'contabilidad.politica_de_inventarios', async (_datos, operador) => ({
    ajusteDeLoSalido: await politicas.ajusteDeLoSalido(operador),
    ajusteDeLoProducido: await politicas.ajusteDeLoProducido(operador),
  }));
  return async () => {};
}
