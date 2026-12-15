import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PerdidaDto, VistaDePerdidas } from '../../dto/perdida.dto.js';
import type { DependenciasDePerdidas } from './dependencias-de-perdidas.js';
import { perdidaParaVer } from './recortar-perdida.js';

export class ObtenerPerdida {
  constructor(private readonly dependencias: Pick<DependenciasDePerdidas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si la pérdida no existe o el operador no la ve. */
  ejecutar(operador: Operador, entrada: { perdidaId: string; vista: VistaDePerdidas }): Promise<PerdidaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      perdidaParaVer(await consultas.obtener(entrada.perdidaId), entrada.vista),
    );
  }
}
