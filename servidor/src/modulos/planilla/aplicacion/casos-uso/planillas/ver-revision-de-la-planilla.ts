import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { RevisionDeLaPlanillaDto } from '../../dto/revision-de-la-planilla.dto.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { planillaExistente } from './dependencias-de-planillas.js';
import { datosIncompletosDe } from './revision-de-datos-incompletos.js';
import { personasSinIgssDe } from './revision-sin-igss.js';

export class VerRevisionDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDeCalculo) {}

  /** Solo consulta. @throws RecursoNoEncontrado si no ve la planilla. */
  ejecutar(operador: Operador, planillaId: string, vista: { verMontos: boolean }): Promise<RevisionDeLaPlanillaDto> {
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
        prestacionesDeMas: await this.prestacionesDeMas(operador, planilla, vista.verMontos),
        exigeMotivoPrestacionDeMas: politica.exigirMotivoPrestacionDeMas,
        datosIncompletos: await datosIncompletosDe(this.dependencias, planilla),
        exigeMotivoDatosIncompletos: politica.exigirMotivoDatosIncompletos,
      };
    });
  }

  /** Las cifras, solo a quien ve montos. Solo de una planilla por aprobar. */
  private async prestacionesDeMas(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>, verMontos: boolean) {
    if (planilla.estado !== 'calculada') return [];
    const excesos = await this.dependencias.prestacionesDeMas.de(operador, planilla);
    return excesos.map(({ relacionId: _, corresponde, pagado, ...exceso }) => ({
      ...exceso,
      sinCalculo: corresponde === null,
      ...(verMontos && {
        corresponde: corresponde === null ? null : deCentavos(corresponde),
        pagado: deCentavos(pagado),
      }),
    }));
  }
}
