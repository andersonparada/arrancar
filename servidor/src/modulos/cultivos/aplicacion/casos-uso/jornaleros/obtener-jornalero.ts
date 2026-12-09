import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { JornaleroDto } from '../../dto/jornalero.dto.js';
import type { DependenciasDeJornaleros } from './dependencias-de-jornaleros.js';

export class ObtenerJornalero {
  constructor(private readonly dependencias: Pick<DependenciasDeJornaleros, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, jornaleroId: string): Promise<JornaleroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(jornaleroId));
  }
}
