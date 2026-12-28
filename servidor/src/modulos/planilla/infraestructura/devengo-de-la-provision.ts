import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { DevengoDeLaProvision } from '../aplicacion/avisos-de-pago-de-prestacion.js';
import type { RepositorioDePlanillas } from '../aplicacion/puertos/puertos-de-planillas.js';
import type { PlanillaId } from '../dominio/planilla.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

/** La fecha de devengo de la planilla, que solo dice algo de la provisión con Contabilidad activa. */
export class DevengoDeLaProvisionDePlanillas implements DevengoDeLaProvision {
  constructor(
    private readonly planillas: Pick<RepositorioDePlanillas, 'buscar'>,
    private readonly modulosActivos: ModulosActivosDeLaCuenta,
  ) {}

  async de({ cuentaId }: Operador, planillaId: string): Promise<string | null> {
    if (!(await this.modulosActivos.activosPara(cuentaId)).has('contabilidad')) return null;
    const planilla = await this.planillas.buscar(Identificador.desde(planillaId) as PlanillaId);
    return planilla?.instantanea().fechaDeDevengo ?? null;
  }
}
