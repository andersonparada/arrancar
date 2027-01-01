import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras-estimacion.contratos.js';
import type { PedidoDeDatosParaEstimar } from '../../core/contratos/libro-de-compras-estimacion.contratos.js';
import '../../core/contratos/multimoneda.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import { tiposDeCambio } from '../../core/monedas/contexto.js';
import type { DatosParaEstimarCompras, MonedasDeLaOrden } from '../aplicacion/puertos/vecinos.js';

export class DatosParaEstimarEnMediador implements DatosParaEstimarCompras {
  consultar(operador: Operador, pedido: PedidoDeDatosParaEstimar) {
    return mediador.enviar(operador, 'libro-de-compras.datos_para_estimar_compra', pedido);
  }
}

/** Sin el módulo que maneja las monedas, la orden solo puede ser en quetzales. */
export class MonedasDeLaOrdenEnMediador implements MonedasDeLaOrden {
  async disponibles(operador: Operador): Promise<string[]> {
    try {
      const { monedas } = await mediador.enviar(operador, 'multimoneda.monedas_disponibles', {});
      return monedas.map((moneda) => moneda.codigo);
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return [];
      throw error;
    }
  }

  async tipoOficial(moneda: string, fecha: string): Promise<string> {
    return (await tiposDeCambio.vigente(moneda, fecha)).referencia;
  }
}
