import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/activos-fijos-origen.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ActivosDePlantaciones } from '../aplicacion/puertos/activos-de-plantaciones.js';

const MODULO = 'cultivos';

/**
 * Las órdenes que Cultivos le pide a Activos fijos por sus plantaciones (`recibir_activo_de_origen`,
 * `anular_activo_de_origen`, `dar_de_baja`): corren en la transacción de quien las pide y no revisan permisos de Activos
 * fijos (CU-P23 = a); el activo queda con `modulo_de_origen` y solo Cultivos lo anula o lo da de baja.
 */
export class ActivosDePlantacionesEnMediador implements ActivosDePlantaciones {
  recibir(
    operador: Operador,
    pedido: { plantacionId: string; descripcion: string; localidadId: string; fecha: string; costoCentavos: number },
  ): Promise<{ activoId: string; claseDeActivoId: string }> {
    const { plantacionId, descripcion, localidadId, fecha, costoCentavos } = pedido;
    return mediador.enviar(operador, 'activos-fijos.recibir_activo_de_origen', {
      modulo: MODULO,
      origenId: plantacionId,
      claseIncisoFiscal: 'plantaciones',
      ...{ descripcion, localidadId, costoCentavos },
      fechaDisponible: fecha,
    });
  }

  async anular(operador: Operador, entrada: { plantacionId: string; motivo: string }): Promise<void> {
    await mediador.enviar(operador, 'activos-fijos.anular_activo_de_origen', {
      modulo: MODULO,
      origenId: entrada.plantacionId,
      motivo: entrada.motivo,
    });
  }

  async darDeBaja(
    operador: Operador,
    entrada: { plantacionId: string; fecha: string; causa: string },
  ): Promise<{ bajaId: string }> {
    const { bajaId } = await mediador.enviar(operador, 'activos-fijos.dar_de_baja', {
      modulo: MODULO,
      origenId: entrada.plantacionId,
      fecha: entrada.fecha,
      causa: 'otra',
      descripcion: entrada.causa,
      autorizadaPor: 'Cultivos: retiro de la plantación',
    });
    return { bajaId };
  }
}
