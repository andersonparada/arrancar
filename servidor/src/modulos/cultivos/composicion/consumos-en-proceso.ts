import { mediador } from '../../core/mediador/contexto.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import { rutasDelModulo } from '../../core/modulos-sistema/rutas-del-modulo.js';
import { aplicacionesDeCiclosAbiertos } from '../infraestructura/persistencia/consumos-en-proceso.consulta.js';

/** Responde qué aplicaciones de insumos eran, a una fecha, de una siembra todavía sin cerrar. */
export function atenderLosConsumosEnProceso() {
  mediador.responder('cultivos', 'inventarios.consumos_en_proceso', async ({ documentosDeOrigen, fecha }) => ({
    documentosDeOrigen: await aplicacionesDeCiclosAbiertos(documentosDeOrigen, fecha),
  }));
  return rutasDelModulo([]);
}
