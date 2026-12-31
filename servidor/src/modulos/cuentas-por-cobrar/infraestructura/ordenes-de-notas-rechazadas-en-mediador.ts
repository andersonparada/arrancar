import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { PedidoDeEmisionDeNuevo } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { NotaRechazadaSinEfecto } from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { OrdenesDeNotasRechazadas } from '../aplicacion/puertos/puertos-de-notas-rechazadas.js';

export class OrdenesDeNotasRechazadasEnMediador implements OrdenesDeNotasRechazadas {
  dejarSinEfecto(operador: Operador, datos: NotaRechazadaSinEfecto) {
    return mediador.enviar(operador, 'libro-de-ventas.dejar_nota_sin_efecto', datos);
  }

  emitirDeNuevo(operador: Operador, datos: PedidoDeEmisionDeNuevo) {
    return mediador.enviar(operador, 'facturacion-fel.emitir_de_nuevo', datos);
  }

  async resolver(operador: Operador, recurso: string, documentoId: string): Promise<void> {
    const datos = { recurso, documentoId, como: 'nota_decidida' as const };
    await mediador.enviar(operador, 'facturacion-fel.resolver_rechazada', datos);
  }
}
