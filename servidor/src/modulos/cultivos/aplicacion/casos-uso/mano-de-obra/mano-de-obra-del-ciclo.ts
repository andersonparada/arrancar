import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { estimarManoDeObra } from '../../../dominio/mano-de-obra-estimada.js';
import type { ManoDeObraDelCicloDto } from '../../dto/labor.dto.js';
import type { ConfiguracionDeJornales } from '../../puertos/labores.js';
import type { ManoDeObraDePlanilla, PrestacionesDeLoEstimado } from '../../puertos/mano-de-obra.js';

const oNulo = (centavos: number | null) => (centavos === null ? null : deCentavos(centavos));

/**
 * La segunda y la tercera cifra del costo de la siembra (§10.4): la mano de obra estimada, por confirmar, y el total con
 * ella. Nulo si no hay nada de Planilla que estimar. Corre en la transacción de quien la pide, que ya exigió ver costos.
 */
export class ManoDeObraDelCiclo {
  constructor(
    private readonly planilla: ManoDeObraDePlanilla & PrestacionesDeLoEstimado,
    private readonly configuracion: ConfiguracionDeJornales,
  ) {}

  async obtener(
    operador: Operador,
    { cicloId, costoRealCentavos }: { cicloId: string; costoRealCentavos: number },
  ): Promise<ManoDeObraDelCicloDto | null> {
    const labores = await this.planilla.delCiclo(operador, cicloId);
    if (labores === null || labores.length === 0) return null;
    const estimada = estimarManoDeObra(labores, await this.factores(operador));
    const { totalCentavos, faltanCargas, laboresPendientes, laboresIncompletas } = estimada;
    return {
      salarial: deCentavos(estimada.salarialCentavos),
      bonificacion: deCentavos(estimada.bonificacionCentavos),
      cuotasPatronales: deCentavos(estimada.cuotasPatronalesCentavos),
      prestaciones: deCentavos(estimada.prestacionesCentavos),
      total: oNulo(totalCentavos),
      totalConLoEstimado: oNulo(totalCentavos === null ? null : costoRealCentavos + totalCentavos),
      faltanCargas,
      laboresPendientes,
      laboresIncompletas,
    };
  }

  /** Los factores de la empresa; sin porcentaje de prestaciones propio, lo que provisiona. */
  private async factores(operador: Operador) {
    const factores = await this.configuracion.obtener(operador);
    const provisionadas = await this.planilla.porOmision(operador);
    return provisionadas === null ? factores : { ...factores, factorDePrestaciones: provisionadas };
  }
}
