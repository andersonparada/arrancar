import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/bancos.contratos.js';
import type { OrigenDeMovimientoContrato } from '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  PagoSustitutoEnBancos,
  PagoSustitutoPorLigar,
} from '../aplicacion/puertos/puertos-de-cheques-anulados.js';

/** Las órdenes de AP-4b a Bancos van por el mediador: este módulo no importa nada del otro. */
export class PagoSustitutoEnBancosEnMediador implements PagoSustitutoEnBancos {
  ligar(operador: Operador, pago: PagoSustitutoPorLigar) {
    return mediador.enviar(operador, 'bancos.ligar_pago_sustituto_de_apertura', pago);
  }

  async desligar(
    operador: Operador,
    pago: { origen: OrigenDeMovimientoContrato; movimientoId: string; motivo: string },
  ): Promise<void> {
    await mediador.enviar(operador, 'bancos.desligar_pago_sustituto_de_apertura', pago);
  }
}
