import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/multimoneda.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderOperacionesConTipoPorRevisar } from '../aplicacion/casos-uso/multimoneda/responder-operaciones-con-tipo-por-revisar.js';
import { ResponderPartidasEnMonedaExtranjera } from '../aplicacion/casos-uso/multimoneda/responder-partidas-en-moneda-extranjera.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConsultasDePartidasEnMonedaDrizzle } from '../infraestructura/persistencia/consultas-de-partidas-en-moneda.drizzle.js';

/**
 * Raíz de composición de las respuestas a Multimoneda (`docs/modulos/diseno-multimoneda.md` §9.2): las partidas en moneda
 * extranjera del mes y las operaciones con tipo por revisar. Sin rutas propias.
 */
export function respuestasDeMultimonedaComponidas(): FastifyPluginAsync {
  const dependencias = {
    consultas: new ConsultasDePartidasEnMonedaDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
  };
  const partidas = new ResponderPartidasEnMonedaExtranjera(dependencias);
  const operaciones = new ResponderOperacionesConTipoPorRevisar(dependencias);
  mediador.responder('cuentas-por-pagar', 'multimoneda.partidas_en_moneda_extranjera', (datos, operador) =>
    partidas.ejecutar(operador, datos),
  );
  mediador.responder('cuentas-por-pagar', 'multimoneda.operaciones_con_tipo_por_revisar', (datos, operador) =>
    operaciones.ejecutar(operador, datos),
  );
  return async () => {};
}
