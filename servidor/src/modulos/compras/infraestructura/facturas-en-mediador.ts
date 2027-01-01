import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/compras.contratos.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import type { LigaOrdenada } from '../../core/contratos/inventarios-por-facturar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { BodegaDeFacturas, VecinosDeLaFactura } from '../aplicacion/puertos/facturas.js';

const origen = { modulo: 'compras' };

export class BodegaDeFacturasEnMediador implements BodegaDeFacturas {
  ligar(operador: Operador, liga: Omit<LigaOrdenada, 'origen'>) {
    return mediador.enviar(operador, 'inventarios.ligar_factura_a_entrada', { ...liga, origen });
  }

  async desligar(operador: Operador, pedido: { ligaId: string; motivo: string }): Promise<void> {
    await mediador.enviar(operador, 'inventarios.desligar_factura_de_entrada', { ...pedido, origen });
  }
}

export class VecinosDeLaFacturaEnMediador implements VecinosDeLaFactura {
  exigirLibre(operador: Operador, documentoDeCompraId: string): Promise<void> {
    return mediador.avisar(operador, 'compras.factura_ligada_por_cambiar', { documentoDeCompraId });
  }
}
