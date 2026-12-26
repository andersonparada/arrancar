import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReposicionDeSalida } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import { SalidaDelPagoNoCoincide } from '../../../dominio/salidas/errores-de-salidas.js';
import { anularLaSalida } from '../../apoyo/salidas-de-valores/anular-la-salida.js';
import {
  sacarLaDePlanilla,
  type DependenciasDeSalidasDePlanilla,
} from '../../apoyo/salidas-de-valores/sacar-la-de-planilla.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * «Corregir el pago» con partidas: la salida anterior se anula **con su misma fecha** y sale la del pago nuevo con la
 * suya. El saldo se mide ya sin la anterior. Es su propia orden: anular un pago sigue siendo solo con fecha de hoy.
 */
export class ReponerSalidaDePlanilla extends CasoDeUsoConFuncion<ReposicionDeSalida, void> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidasDePlanilla) {
    super(dependencias.guardia);
  }

  /** @throws SalidaDelPagoNoCoincide, MesDeSalidaCerrado y lo de sacar la nueva. */
  protected async correr(operador: Operador, { pagoAnteriorId, motivo, salida }: ReposicionDeSalida): Promise<void> {
    const anterior = await this.dependencias.salidas.bloquearVigenteDePlanilla({ pagoDePlanillaId: pagoAnteriorId });
    if (!anterior) throw new SalidaDelPagoNoCoincide();
    await anularLaSalida(this.dependencias, operador, { salida: anterior, motivo, fecha: anterior.fecha });
    await sacarLaDePlanilla(this.dependencias, operador, { ...salida, motivo });
  }
}
