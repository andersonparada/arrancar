import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { FechaDeInicioDeLaEmpresa } from '../aplicacion/puertos/labores.js';

/** La fecha de inicio va por el mediador: este módulo no importa nada de Empresas. */
export class FechaDeInicioEnMediador implements FechaDeInicioDeLaEmpresa {
  async obtener(operador: Operador): Promise<string | null> {
    const carga = await mediador.enviar(operador, 'empresas.obtener_carga_inicial', { empresaId: operador.empresaId });
    return carga.fechaDeInicio;
  }
}
