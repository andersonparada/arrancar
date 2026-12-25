import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SalidaParaPlanilla } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import {
  sacarLaDePlanilla,
  type DependenciasDeSalidasDePlanilla,
} from '../../apoyo/salidas-de-valores/sacar-la-de-planilla.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * Atiende la orden de Planilla de pagar con el dinero guardado: corre dentro de la transacción del pago, así que si no
 * se puede sacar, tampoco queda el pago.
 */
export class SacarParaPlanilla extends CasoDeUsoConFuncion<SalidaParaPlanilla, { salidaId: string }> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidasDePlanilla) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado, DineroYaContado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente */
  protected async correr(operador: Operador, pedido: SalidaParaPlanilla): Promise<{ salidaId: string }> {
    const { id } = await sacarLaDePlanilla(this.dependencias, operador, pedido);
    return { salidaId: id };
  }
}
