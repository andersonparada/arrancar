import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/planilla-dinero-guardado.contratos.js';
import type {
  PagoEnEfectivoAnulado,
  SalidaParaPlanilla,
} from '../../core/contratos/planilla-dinero-guardado.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DineroGuardadoDeVentas } from '../aplicacion/puertos/puertos-del-dinero-guardado.js';
import { DineroGuardadoNoDisponible } from '../dominio/pagos/errores-del-dinero-guardado.js';

/** Las órdenes a quien guarda el efectivo de las ventas van por el mediador: Planilla no importa nada de ese módulo. */
export class DineroGuardadoEnMediador implements DineroGuardadoDeVentas {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async exigirDisponible({ cuentaId }: Operador): Promise<void> {
    const activos = await this.modulosActivos.activosPara(cuentaId);
    if (!activos.has('cuentas-por-cobrar')) throw new DineroGuardadoNoDisponible();
  }

  async sacar(operador: Operador, salida: SalidaParaPlanilla): Promise<void> {
    await mediador.enviar(operador, 'cuentas-por-cobrar.sacar_para_planilla', salida);
  }

  pagoAnulado(operador: Operador, anulado: PagoEnEfectivoAnulado): Promise<void> {
    return mediador.avisar(operador, 'planilla.pago_en_efectivo_anulado', anulado);
  }
}
