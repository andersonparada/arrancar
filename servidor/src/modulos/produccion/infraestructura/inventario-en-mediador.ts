import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  InventarioParaRecetas,
  RenglonMedido,
  RenglonPorMedir,
} from '../aplicacion/puertos/inventario-para-recetas.js';

/** Lo que Producción le pide a Inventarios, por el mediador y en la transacción de quien pide. */
export class InventarioEnMediador implements InventarioParaRecetas {
  async medir(operador: Operador, renglones: RenglonPorMedir[], aceptarInactivos = false): Promise<RenglonMedido[]> {
    const datos = { renglones, aceptarInactivos };
    const respuesta = await mediador.enviar(operador, 'inventarios.medir_renglones', datos);
    return respuesta.renglones;
  }

  async marcarSiLlevaExistencia(operador: Operador, articuloId: string, llevaExistencia: boolean): Promise<void> {
    await mediador.enviar(operador, 'inventarios.marcar_si_lleva_existencia', { articuloId, llevaExistencia });
  }
}
