import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import { ComplementoSinSueldoPagado } from '../dominio/errores-de-vacaciones.js';
import { hayDiasSinSueldoPagado } from '../dominio/vacaciones/complemento-del-goce.js';
import { fechasDe } from './goces-del-calculo.js';
import type { LectorDeHistorialDeFiniquito } from './puertos/puertos-de-finiquito.js';

/** Un goce «con su sueldo» ya registrado. */
export interface GocePorMedir {
  trabajadorId: string;
  primerDia: string;
  ultimoDia: string;
}

export interface DependenciasDelSueldoDeLosComplementos {
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial' | 'nombres'>;
}

/** El complemento solo vale mientras el sueldo de los días del goce siga pagado (PL-COM-e). */
export class SueldoDeLosComplementos {
  constructor(private readonly dependencias: DependenciasDelSueldoDeLosComplementos) {}

  /** @throws ComplementoSinSueldoPagado */
  async exigir(goce: GocePorMedir, recibos: readonly ReciboHistorico[]): Promise<void> {
    const fechas = fechasDe({ ...goce, novedadId: '', pago: 'con_su_sueldo' });
    if (!hayDiasSinSueldoPagado(recibos, fechas)) return;
    const { trabajadorId, primerDia: desde, ultimoDia: hasta } = goce;
    const nombres = await this.dependencias.historial.nombres([trabajadorId]);
    throw new ComplementoSinSueldoPagado({ persona: nombres.get(trabajadorId) ?? 'Una persona', desde, hasta });
  }
}
