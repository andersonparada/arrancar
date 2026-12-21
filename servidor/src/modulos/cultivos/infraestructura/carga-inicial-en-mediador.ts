import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { CargaInicialDeLaEmpresa } from '../aplicacion/puertos/carga-inicial.js';

/** La carga inicial va por el mediador: este módulo no importa nada de Empresas. */
export class CargaInicialEnMediador implements CargaInicialDeLaEmpresa {
  obtener(operador: Operador): Promise<{ fechaDeInicio: string | null; cerrada: boolean }> {
    return mediador.enviar(operador, 'empresas.obtener_carga_inicial', { empresaId: operador.empresaId });
  }
}
