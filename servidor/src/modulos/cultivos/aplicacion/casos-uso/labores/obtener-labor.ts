import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LaborDto, VistaDeCostos } from '../../dto/labor.dto.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';
import { laborParaVer } from './recortar-labor.js';

export class ObtenerLabor {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** @throws RecursoNoEncontrado si la labor no existe o el operador no la ve. */
  ejecutar(
    operador: Operador,
    entrada: { laborId: string; vista: Pick<VistaDeCostos, 'verCostos' | 'verDpi'> },
  ): Promise<LaborDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      laborParaVer(await consultas.obtener(entrada.laborId), entrada.vista),
    );
  }
}
