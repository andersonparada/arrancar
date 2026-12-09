import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/multimoneda.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ResponderOperacionesConTipoPorRevisarDeBancos } from '../aplicacion/casos-uso/ordenes/responder-operaciones-con-tipo-por-revisar.js';
import { ResponderPartidasEnMonedaExtranjeraDeBancos } from '../aplicacion/casos-uso/ordenes/responder-partidas-en-moneda-extranjera.js';
import { ConsultasDeMonedaExtranjeraDrizzle } from '../infraestructura/persistencia/consultas-de-moneda-extranjera.drizzle.js';

/**
 * Raíz de composición de las respuestas a Multimoneda (§9.2): las cuentas en moneda extranjera y las conversiones del
 * mes, y los movimientos con tipo de referencia por revisar. Sin rutas propias.
 */
export function respuestasDeMonedaExtranjeraComponidas(): FastifyPluginAsync {
  const consultas = new ConsultasDeMonedaExtranjeraDrizzle();
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const partidas = new ResponderPartidasEnMonedaExtranjeraDeBancos(consultas);
  const porRevisar = new ResponderOperacionesConTipoPorRevisarDeBancos(consultas);
  mediador.responder('bancos', 'multimoneda.partidas_en_moneda_extranjera', (rango, operador) =>
    unidadDeTrabajo.ejecutar(operador, () => partidas.ejecutar(rango)),
  );
  mediador.responder('bancos', 'multimoneda.operaciones_con_tipo_por_revisar', (rango, operador) =>
    unidadDeTrabajo.ejecutar(operador, () => porRevisar.ejecutar(rango)),
  );
  return async () => {};
}
