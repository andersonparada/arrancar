import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderAContabilidadDeCajaChica } from '../aplicacion/casos-uso/contabilidad/responder-a-contabilidad.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/saldos-para-contabilidad.drizzle.js';

/**
 * Raíz de composición de las respuestas a Contabilidad: los saldos de Caja chica y de lo que tiene sin asignar
 * (`contabilidad.saldos_de_auxiliares`) y los fondos que se pueden enlazar (`contabilidad.llaves_de_enlace`); sin rutas propias.
 */
export function respuestasAContabilidadComponidas(): FastifyPluginAsync {
  const responder = new ResponderAContabilidadDeCajaChica(
    new ConsultasParaContabilidadDrizzle(),
    new CargaInicialEnMediador(),
  );
  mediador.responder('caja-chica', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.saldos(operador, datos),
  );
  mediador.responder('caja-chica', 'contabilidad.llaves_de_enlace', (datos) => responder.llaves(datos));
  return async () => {};
}
