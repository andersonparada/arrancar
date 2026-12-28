import '../../core/contratos/empresas.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InicioDeLaEmpresaDeGanaderia } from '../aplicacion/puertos/inicio-de-la-empresa.js';

/** La fecha de inicio va por el mediador: este módulo no importa nada de Empresas. Solo lee, sin bloquear el cierre. */
export class InicioDeLaEmpresaEnMediador implements InicioDeLaEmpresaDeGanaderia {
  async fecha(operador: Operador): Promise<string | null> {
    const pedido = { empresaId: operador.empresaId, sinBloqueo: true };
    return (await mediador.enviar(operador, 'empresas.obtener_carga_inicial', pedido)).fechaDeInicio;
  }
}
