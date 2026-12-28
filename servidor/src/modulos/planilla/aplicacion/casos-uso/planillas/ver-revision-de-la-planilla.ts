import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { RevisionDeLaPlanillaDto } from '../../dto/revision-de-la-planilla.dto.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaExistente } from './dependencias-de-planillas.js';
import { personasSinIgssDe } from './revision-sin-igss.js';

export class VerRevisionDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /** Solo consulta. @throws RecursoNoEncontrado si no ve la planilla. */
  ejecutar(operador: Operador, planillaId: string): Promise<RevisionDeLaPlanillaDto> {
    const { unidadDeTrabajo, planillas, politicas, revision, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = (await planillaExistente(planillas, planillaId)).instantanea();
      const politica = await politicas.paraAprobar(operador);
      return {
        diasSinAnotar: await revision.diasSinAnotar(operador, planilla, politica.semanasDeFinDeSemana),
        exigeMotivoDeDias: politica.exigirMotivoDiasSinAnotar,
        laboresSinDestino: await revision.laboresSinDestino(operador, planilla),
        personasSinIgss: await personasSinIgssDe(this.dependencias, planilla),
        exigeMotivoSinIgss: politica.exigirMotivoSinIgss,
        localidadesSinDepartamento: await aprobacion.localidadesSinDepartamento(planillaId),
        prestacionesDeMas: await this.prestacionesDeMas(operador, planilla),
        exigeMotivoPrestacionDeMas: politica.exigirMotivoPrestacionDeMas,
      };
    });
  }

  /** Sin cifras: esta consulta no pide ver montos. Solo de una planilla por aprobar. */
  private async prestacionesDeMas(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>) {
    if (planilla.estado !== 'calculada') return [];
    const excesos = await this.dependencias.prestacionesDeMas.de(operador, planilla);
    return excesos.map(({ trabajadorId, nombre, prestacion, periodo, corresponde }) => ({
      trabajadorId,
      nombre,
      prestacion,
      periodo,
      sinCalculo: corresponde === null,
    }));
  }
}
