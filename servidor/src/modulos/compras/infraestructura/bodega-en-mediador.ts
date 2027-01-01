import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { BodegaDeRecepciones, EntradaEnBodega, EntradaParaBodega } from '../aplicacion/puertos/bodega.js';

const origenDe = (recepcionId: string) => ({ modulo: 'compras', documentoId: recepcionId });

/** La mercadería la anota Inventarios como un «Me llegó», ligado al recibo. */
export class BodegaEnMediador implements BodegaDeRecepciones {
  registrarEntrada(operador: Operador, { recepcionId, ...entrada }: EntradaParaBodega): Promise<EntradaEnBodega> {
    const datos = { ...entrada, origen: origenDe(recepcionId) };
    return mediador.enviar(operador, 'inventarios.registrar_entrada_por_facturar', datos);
  }

  async anularEntrada(operador: Operador, { recepcionId, motivo }: { recepcionId: string; motivo: string }) {
    const datos = { origen: origenDe(recepcionId), motivo };
    await mediador.enviar(operador, 'inventarios.anular_entrada_por_facturar', datos);
  }
}
