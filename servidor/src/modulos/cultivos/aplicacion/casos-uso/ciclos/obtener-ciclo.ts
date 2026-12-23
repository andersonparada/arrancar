import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import { avisosDeTierraSembrada } from './avisos-de-tierra-sembrada.js';
import type { DependenciasDeCiclos } from './dependencias-de-ciclos.js';

export class ObtenerCiclo {
  constructor(private readonly dependencias: Pick<DependenciasDeCiclos, 'unidadDeTrabajo' | 'consultas' | 'tierra'>) {}

  /**
   * La ficha del ciclo, con sus avisos.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   */
  ejecutar(operador: Operador, cicloId: string): Promise<CicloDto> {
    const { unidadDeTrabajo, consultas, tierra } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await consultas.obtener(cicloId);
      const avisos = await avisosDeTierraSembrada(tierra, operador, ciclo);
      return avisos.length > 0 ? { ...ciclo, avisos } : ciclo;
    });
  }
}
