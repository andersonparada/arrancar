import type { FastifyPluginAsync } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { EntradaPorFacturarOrdenada } from '../../core/contratos/inventarios-por-facturar.contratos.js';
import '../../core/contratos/presupuestos-pedido.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/anular-por-facturar.js';
import { RegistrarEntradaPorFacturar } from '../aplicacion/casos-uso/entradas-por-facturar/registrar-entrada-por-facturar.js';
import { BajasPorFacturarDrizzle } from '../infraestructura/persistencia/bajas-por-facturar.drizzle.js';
import { ConsultasDeRecepcionesDrizzle } from '../infraestructura/persistencia/consultas-de-recepciones.drizzle.js';
import { LigasPorFacturarDrizzle } from '../infraestructura/persistencia/ligas-por-facturar.drizzle.js';
import { recibidoParaPresupuesto } from '../infraestructura/persistencia/recibido-para-presupuesto.consulta.js';
import { dependenciasDeEntradasPorFacturar } from './entradas-por-facturar.js';

async function anotar(registrar: RegistrarEntradaPorFacturar, datos: EntradaPorFacturarOrdenada, operador: Operador) {
  const { origen, ...solicitud } = datos;
  const renglones = solicitud.renglones.map(({ precio, ...renglon }) => ({
    ...renglon,
    precio: precio && { ...precio, origen: 'orden' as const },
  }));
  const entrada = await registrar.ejecutarPorOrden(operador, { ...solicitud, renglones }, origen);
  // Los avisos del alta no llevan montos.
  return { documentoId: entrada.id, avisos: entrada.avisos };
}

/**
 * Atiende por el mediador lo que otro módulo recibe sin factura (ORD-C3): anota el «Me llegó» y lo anula. No tiene ruta
 * HTTP ni permiso propio: lo exige la ruta de origen. Devuelve un plugin vacío para encajar en las rutas del módulo.
 */
export function atenderOrdenesPorFacturar(): FastifyPluginAsync {
  const d = dependenciasDeEntradasPorFacturar();
  const registrar = new RegistrarEntradaPorFacturar(d);
  const anular = new AnularPorFacturar(
    {
      ...d,
      ligas: new LigasPorFacturarDrizzle(),
      bajas: new BajasPorFacturarDrizzle(),
      recepciones: new ConsultasDeRecepcionesDrizzle(),
    },
    'entrada_por_facturar',
  );
  mediador.atender('inventarios', 'inventarios.registrar_entrada_por_facturar', (datos, operador) =>
    anotar(registrar, datos, operador),
  );
  mediador.atender('inventarios', 'inventarios.anular_entrada_por_facturar', async (datos, operador) => ({
    documentoId: await anular.ejecutarPorOrden(operador, datos),
  }));
  mediador.responder('inventarios', 'inventarios.recibido_sin_factura', () => recibidoParaPresupuesto());
  return async () => {};
}
