import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RevisarCierreDeCargaEnElLibro } from '../aplicacion/casos-uso/fecha-de-inicio/revisar-cierre-de-carga-en-el-libro.js';
import { ComprasEmitidasAntesDrizzle } from '../infraestructura/persistencia/compras-emitidas-antes.drizzle.js';

/**
 * Raíz de composición de la revisión del cierre de la carga inicial: registra en el mediador que este módulo responde
 * la pregunta de Empresas (sin rutas propias).
 */
export function respuestasDeCierreDeCargaComponidas(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const revisar = new RevisarCierreDeCargaEnElLibro({ unidadDeTrabajo, compras: new ComprasEmitidasAntesDrizzle() });
  mediador.responder('libro-de-compras', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  return async () => {};
}
