import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { siguienteMesPorCerrar } from '../../../dominio/cierre/calendario-de-cierre.js';
import type { EstadoDeLosPeriodosDto } from '../../dto/cierre.dto.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { aPeriodoDto } from './dtos-de-cierre.js';

/** Los períodos de la empresa, cuál toca cerrar y cuál es el único que se puede reabrir (`periodos.ver`). */
export class ListarPeriodos {
  constructor(private readonly dependencias: DependenciasDeCierre) {}

  ejecutar(operador: Operador): Promise<EstadoDeLosPeriodosDto> {
    const { unidadDeTrabajo, inicios, periodos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('compartido');
      const ultimoCerrado = await periodos.ultimoNoAbierto();
      return {
        siguienteMes: inicio ? siguienteMesPorCerrar({ ultimoCerrado, fechaDeInicio: inicio.fecha }) : null,
        ultimoCerrado,
        periodos: (await periodos.listar()).map(aPeriodoDto),
      };
    });
  }
}
