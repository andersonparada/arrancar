import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { DatosPorRelacion } from './liquidacion-de-las-relaciones.js';
import type { MedidorDeComplementos } from './medidor-de-complementos.js';
import type { RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';
import type { ConsultasDeGocesDelCalculo, GoceRegistrado } from './puertos/puertos-de-vacaciones.js';

/** El complemento de un goce que entra en el finiquito. */
export interface ComplementoDeUnGoce {
  novedadId: string;
  desde: string;
  hasta: string;
  /** Centavos. */
  monto: number;
}

export interface DependenciasDeLosComplementosDelFiniquito {
  goces: Pick<ConsultasDeGocesDelCalculo, 'porCompletar'>;
  medidor: Pick<MedidorDeComplementos, 'medir'>;
}

/** Si la relación termina, los complementos que ninguna planilla de vacaciones pagó entran en su finiquito (PL-COM-e). */
export class ComplementosDelFiniquito {
  constructor(private readonly dependencias: DependenciasDeLosComplementosDelFiniquito) {}

  /** Los mismos datos de cada relación, con sus complementos pendientes. */
  async agregar(
    operador: Operador,
    planillaId: string,
    { relaciones, propios }: { relaciones: readonly RelacionPorLiquidar[]; propios: DatosPorRelacion },
  ): Promise<DatosPorRelacion> {
    const ids = [...new Set(relaciones.map(({ trabajadorId }) => trabajadorId))];
    const pendientes = await this.dependencias.goces.porCompletar(planillaId, ids);
    const resultado = new Map(propios);
    for (const relacion of relaciones) {
      const suyos = pendientes.filter((goce) => esDeLaRelacion(goce, relacion));
      const complementos = await this.medidos(operador, suyos);
      resultado.set(relacion.relacionId, { ...resultado.get(relacion.relacionId)!, complementos });
    }
    return resultado;
  }

  private async medidos(operador: Operador, goces: readonly GoceRegistrado[]): Promise<ComplementoDeUnGoce[]> {
    const medidos: ComplementoDeUnGoce[] = [];
    for (const goce of goces) {
      const { monto } = await this.dependencias.medidor.medir(operador, goce);
      const { novedadId, primerDia: desde, ultimoDia: hasta } = goce;
      if (monto > 0) medidos.push({ novedadId, desde, hasta, monto });
    }
    return medidos;
  }
}

const esDeLaRelacion = (goce: GoceRegistrado, { trabajadorId, fechaDeInicio, fechaDeFin }: RelacionPorLiquidar) =>
  goce.trabajadorId === trabajadorId && goce.primerDia >= fechaDeInicio && goce.primerDia <= fechaDeFin;
