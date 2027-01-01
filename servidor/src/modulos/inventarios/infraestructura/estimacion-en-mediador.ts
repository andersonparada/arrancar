import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras-estimacion.contratos.js';
import type { PedidoDeDatosParaEstimar } from '../../core/contratos/libro-de-compras-estimacion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DatosParaEstimarCompras } from '../aplicacion/puertos/entradas-por-facturar.js';

/** Los regímenes, la tasa y el IDP se le preguntan al Libro de compras, que es quien sabe de impuestos. */
export class DatosParaEstimarEnMediador implements DatosParaEstimarCompras {
  consultar(operador: Operador, pedido: PedidoDeDatosParaEstimar) {
    return mediador.enviar(operador, 'libro-de-compras.datos_para_estimar_compra', pedido);
  }
}
