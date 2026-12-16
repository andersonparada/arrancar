import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CosechaDto, VistaDeCosechas } from '../../dto/cosecha.dto.js';
import { cosechaParaVer } from './recortar-cosecha.js';
import type { DependenciasDeCosechas } from './dependencias-de-cosechas.js';

export class ObtenerCosecha {
  constructor(private readonly dependencias: Pick<DependenciasDeCosechas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si la cosecha no existe o el operador no la ve. */
  ejecutar(operador: Operador, entrada: { cosechaId: string; vista: VistaDeCosechas }): Promise<CosechaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      cosechaParaVer(await consultas.obtener(entrada.cosechaId), entrada.vista),
    );
  }
}
