import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { CostosDelCicloDto, VistaDeCostos } from '../../dto/labor.dto.js';
import type { AvisosDeRentaDelCiclo } from '../../puertos/renta-en-especie.js';
import type { ManoDeObraDelCiclo } from '../mano-de-obra/mano-de-obra-del-ciclo.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';

export class ObtenerCostosDelCiclo {
  constructor(
    private readonly dependencias: DependenciasDeLabores,
    private readonly avisosDeRenta: AvisosDeRentaDelCiclo,
    private readonly manoDeObra: Pick<ManoDeObraDelCiclo, 'obtener'>,
  ) {}

  /**
   * El auxiliar de costos del ciclo con su costo real y los avisos de R-11. Es dinero: además de la ruta, el caso de uso exige `costos.ver`.
   * Los avisos de R-11 salen solo si `verContratos` es verdadero (si falta, no salen) (el `.ver` de los contratos de Parcelas).
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; vista: Pick<VistaDeCostos, 'verCostos'>; verContratos?: boolean },
  ): Promise<CostosDelCicloDto> {
    const { unidadDeTrabajo, auxiliar } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!entrada.vista.verCostos) throw new SinPermisoDeCostos();
      const costos = await auxiliar.deCiclo(entrada.cicloId);
      // El aviso nombra el contrato y su producto: solo lo ve quien puede ver contratos.
      const avisos = entrada.verContratos ? await this.avisosDeRenta.deCiclo(operador, entrada.cicloId) : [];
      const pedido = { cicloId: entrada.cicloId, costoRealCentavos: aCentavos(costos.costoReal) };
      return { ...costos, avisos, manoDeObraEstimada: await this.manoDeObra.obtener(operador, pedido) };
    });
  }
}
