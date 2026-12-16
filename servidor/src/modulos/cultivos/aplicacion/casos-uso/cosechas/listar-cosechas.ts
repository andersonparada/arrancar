import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CosechaDto, FiltrosDeCosechas, VistaDeCosechas } from '../../dto/cosecha.dto.js';
import { cosechaParaVer } from './recortar-cosecha.js';
import type { DependenciasDeCosechas } from './dependencias-de-cosechas.js';

export class ListarCosechas {
  constructor(private readonly dependencias: Pick<DependenciasDeCosechas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Las cosechas del ciclo, la localidad o la bodega que el operador ve, de la más reciente a la más antigua. */
  ejecutar(operador: Operador, entrada: { filtros: FiltrosDeCosechas; vista: VistaDeCosechas }): Promise<CosechaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cosechas = await consultas.listar(entrada.filtros);
      return cosechas.map((cosecha) => cosechaParaVer(cosecha, entrada.vista));
    });
  }
}
