import type { FastifyPluginAsync } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import type { LigaOrdenada } from '../../core/contratos/inventarios-por-facturar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { DesligarFactura } from '../aplicacion/casos-uso/ligas/desligar-factura.js';
import { LigarFactura } from '../aplicacion/casos-uso/ligas/ligar-factura.js';
import { DiferenciaPideMotivo, DiferenciaPideMotivoSinCostos, NadaPorLigar } from '../dominio/errores-de-ligas.js';
import { dependenciasDeLigas } from './ligas.js';

async function ligar(caso: LigarFactura, { origen, verCostos, ...solicitud }: LigaOrdenada, operador: Operador) {
  try {
    const pedido = { solicitud, ensayo: false, verCostos: true, origen: origen.modulo };
    const { ligaId, avisos } = await caso.ejecutar(operador, pedido);
    return { ligaId, avisos };
  } catch (error) {
    if (error instanceof NadaPorLigar) return { ligaId: null, avisos: [] };
    if (error instanceof DiferenciaPideMotivo && !verCostos) throw new DiferenciaPideMotivoSinCostos();
    throw error;
  }
}

/**
 * Atiende por el mediador la liga de la factura de lo que otro módulo recibió (ORD-C4). Sin ruta ni permiso propio: lo
 * exige la ruta de origen. Devuelve un plugin vacío para encajar en las rutas del módulo.
 */
export function atenderOrdenesDeLigas(): FastifyPluginAsync {
  const d = dependenciasDeLigas();
  const caso = new LigarFactura(d);
  const deshacer = new DesligarFactura(d);
  mediador.atender('inventarios', 'inventarios.ligar_factura_a_entrada', (datos, operador) =>
    ligar(caso, datos, operador),
  );
  mediador.atender('inventarios', 'inventarios.desligar_factura_de_entrada', async (datos, operador) => {
    const { ligaId, motivo, origen } = datos;
    await deshacer.ejecutar(operador, { ligaId, motivo, origen: origen.modulo });
    return { ligaId };
  });
  return async () => {};
}
