import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AprobacionesDeBancos } from '../aplicacion/puertos/puertos-de-devoluciones.js';

/** Las preguntas a Bancos sobre sus aprobaciones, por el mediador. Solo se hacen con Bancos activo. */
export class AprobacionesDeBancosEnMediador implements AprobacionesDeBancos {
  control(operador: Operador, tipo: 'cheque' | 'nota_de_debito') {
    return mediador.enviar(operador, 'bancos.control_de_aprobacion', { tipo });
  }

  evaluar(operador: Operador, pago: Parameters<AprobacionesDeBancos['evaluar']>[1]) {
    return mediador.enviar(operador, 'bancos.evaluar_aprobacion', pago);
  }
}
