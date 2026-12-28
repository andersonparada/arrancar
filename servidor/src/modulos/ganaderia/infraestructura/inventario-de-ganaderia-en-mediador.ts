import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InventarioDeGanaderia, PedidoDeDescarga } from '../aplicacion/puertos/inventario-de-ganaderia.js';

const MODULO = 'ganaderia';

/** Le ordena a Inventarios, por el mediador y dentro de la transacción de quien pide, la salida de bodega y su anulación. */
export class InventarioDeGanaderiaEnMediador implements InventarioDeGanaderia {
  constructor(private readonly modulos: ModulosActivosDeLaCuenta) {}

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulos.activosPara(cuentaId)).has('inventarios');
  }

  async descargar(operador: Operador, pedido: PedidoDeDescarga): Promise<string> {
    const { origenId, articuloId, cantidad, loteId, ...resto } = pedido;
    const respuesta = await mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
      ...resto,
      exigirConceptoDeGasto: true,
      origen: { modulo: MODULO, documentoId: origenId },
      renglones: [{ articuloId, cantidad, loteId: loteId ?? null }],
    });
    return respuesta.documentoId;
  }

  async anularDescarga(operador: Operador, { origenId, motivo }: { origenId: string; motivo: string }): Promise<void> {
    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
      origen: { modulo: MODULO, documentoId: origenId },
      clase: 'salida_por_consumo',
      motivo,
    });
  }
}
