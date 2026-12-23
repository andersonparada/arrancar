import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { CargaInicial, EstadoDeLaCarga } from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';

/** La carga inicial va por el mediador: este módulo no importa nada de Empresas. */
export class CargaInicialEnMediador implements CargaInicial {
  constructor(private readonly opciones: { sinBloqueo?: boolean } = {}) {}

  obtener(operador: Operador): Promise<EstadoDeLaCarga> {
    const datos = { empresaId: operador.empresaId, ...this.opciones };
    return mediador.enviar(operador, 'empresas.obtener_carga_inicial', datos);
  }
}
