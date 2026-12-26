import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { netoDe } from '../../../dominio/costo-de-planilla.js';
import type { DependenciasDelCostoDePlanilla } from './dependencias.js';

export class SiembrasCerradasDeLaPlanilla {
  constructor(private readonly dependencias: Pick<DependenciasDelCostoDePlanilla, 'costos' | 'ciclos'>) {}

  /**
   * Los nombres de las siembras cuyo costo de esta planilla sigue fuera por haber estado ya cerradas: lo mismo que se
   * avisó al aprobar, para repetirlo en su ficha. Al reabrirlas el costo entra y dejan de salir. Solo lee.
   */
  async ejecutar(planillaId: string): Promise<{ siembrasCerradas: string[] }> {
    const nombres = new Set<string>();
    for (const cargo of await this.dependencias.costos.cargosVigentes(planillaId)) {
      if (cargo.tratamiento !== 'a_variacion' || cargo.cicloId === null || netoDe(cargo) === 0) continue;
      if (await this.dependencias.costos.estaEnElAuxiliar(cargo.id)) continue;
      const ciclo = await this.dependencias.ciclos.buscar(Identificador.desde(cargo.cicloId));
      if (ciclo) nombres.add(ciclo.instantanea().nombre);
    }
    return { siembrasCerradas: [...nombres].sort((a, b) => a.localeCompare(b, 'es')) };
  }
}
