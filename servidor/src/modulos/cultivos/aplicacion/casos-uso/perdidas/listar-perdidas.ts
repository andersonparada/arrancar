import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltrosDePerdidas, PerdidaDto, VistaDePerdidas } from '../../dto/perdida.dto.js';
import type { DependenciasDePerdidas } from './dependencias-de-perdidas.js';
import { perdidaParaVer } from './recortar-perdida.js';

export class ListarPerdidas {
  constructor(private readonly dependencias: Pick<DependenciasDePerdidas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Las pérdidas de la localidad o el ciclo que el operador ve, de la más reciente a la más antigua. */
  ejecutar(operador: Operador, entrada: { filtros: FiltrosDePerdidas; vista: VistaDePerdidas }): Promise<PerdidaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const perdidas = await consultas.listar(entrada.filtros);
      return perdidas.map((perdida) => perdidaParaVer(perdida, entrada.vista));
    });
  }
}
