import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { JornaleroDto } from '../../dto/jornalero.dto.js';
import type { DependenciasDeJornaleros } from './dependencias-de-jornaleros.js';

/** Los jornaleros de la empresa, ordenados por nombre. */
export class ListarJornaleros {
  constructor(private readonly dependencias: Pick<DependenciasDeJornaleros, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<JornaleroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
