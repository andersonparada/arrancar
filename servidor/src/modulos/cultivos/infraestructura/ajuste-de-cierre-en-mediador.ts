import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  AjusteHecho,
  AjustePedido,
  InventarioParaCerrar,
  PedidoDeDesglose,
} from '../aplicacion/puertos/cierres.js';

const MODULO = 'cultivos';

/**
 * Las órdenes que el cierre le pide a Inventarios (`ajustar_costo_de_origen`, `anular_documento_de_origen`): corren en la
 * transacción del cierre. El monto es la suma de las partes y su signo decide si es un costo adicional o una rebaja.
 */
export class AjusteDeCierreEnMediador implements InventarioParaCerrar {
  async ajustar(operador: Operador, pedido: AjustePedido): Promise<AjusteHecho> {
    const { cierreId, fecha, documentosDeEntrada, cosechas, partes } = pedido;
    const respuesta = await mediador.enviar(operador, 'inventarios.ajustar_costo_de_origen', {
      modulo: MODULO,
      documentoDeOrigenId: cierreId,
      origenDeLasEntradas: cosechas,
      fecha,
      entradas: documentosDeEntrada,
      montoCentavos: partes.reduce((suma, parte) => suma + parte.montoCentavos, 0),
      base: 'valor',
      partes,
    });
    const { ajusteDeLoSalido, ajusteDeLoProducido, obrasEnUso } = respuesta;
    return {
      ...{ documentoId: respuesta.documentoId, repartos: respuesta.repartos },
      ...{ ajusteDeLoSalido, ajusteDeLoProducido, obrasEnUso },
      absorbidoCentavos: respuesta.repartos.reduce((suma, r) => suma + r.absorbidoCentavos, 0),
      aResultadosCentavos: respuesta.repartos.reduce((suma, r) => suma + r.aResultadosCentavos, 0),
    };
  }

  async desglosar(operador: Operador, pedido: PedidoDeDesglose) {
    const { fecha, documentosDeEntrada, cosechas, partes } = pedido;
    const respuesta = await mediador.enviar(operador, 'inventarios.desglosar_por_salida', {
      modulo: MODULO,
      origenDeLasEntradas: cosechas,
      fecha,
      entradas: documentosDeEntrada,
      partes,
    });
    return respuesta.repartos;
  }

  async anular(
    operador: Operador,
    entrada: { cierreId: string; clase: 'costo_adicional' | 'rebaja_de_costo'; motivo: string },
  ): Promise<void> {
    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
      origen: { modulo: MODULO, documentoId: entrada.cierreId },
      clase: entrada.clase,
      motivo: entrada.motivo,
    });
  }
}
