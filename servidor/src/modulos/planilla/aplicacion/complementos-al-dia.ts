import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { ComplementoPorRecalcular } from '../dominio/errores-de-vacaciones.js';
import type { MedidorDeComplementos } from './medidor-de-complementos.js';
import type { LectorDeHistorialDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { ConsultasDeGocesDelCalculo } from './puertos/puertos-de-vacaciones.js';

export interface DependenciasDeLosComplementosAlDia {
  goces: Pick<ConsultasDeGocesDelCalculo, 'completadosEn' | 'complementosMedidosEn'>;
  medidor: Pick<MedidorDeComplementos, 'medir'>;
  historial: Pick<LectorDeHistorialDeFiniquito, 'nombres'>;
}

/**
 * Al aprobar se vuelve a medir el complemento de cada goce que la planilla lleva (PL-COM-e): si la ordinaria de esos días
 * se anuló, o se rehízo con otro sueldo después de calcular, no se paga la cifra vieja.
 */
export class ComplementosAlDia {
  constructor(private readonly dependencias: DependenciasDeLosComplementosAlDia) {}

  /** @throws ComplementoSinSueldoPagado o ComplementoPorRecalcular */
  async exigir(operador: Operador, planillaId: string): Promise<void> {
    const { goces, medidor, historial } = this.dependencias;
    const completados = await goces.completadosEn(planillaId);
    if (completados.length === 0) return;
    const calculados = await goces.complementosMedidosEn(planillaId);
    for (const goce of completados) {
      const { monto } = await medidor.medir(operador, goce);
      if (monto === (calculados.get(goce.novedadId) ?? 0)) continue;
      const nombres = await historial.nombres([goce.trabajadorId]);
      throw new ComplementoPorRecalcular(nombres.get(goce.trabajadorId) ?? 'una persona');
    }
  }
}
