import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MarcosDto } from '../../dto/marco.dto.js';
import { marcoADto, type DependenciasDeMarcos } from './dependencias-de-marcos.js';

export class ListarMarcos {
  constructor(
    private readonly dependencias: Pick<DependenciasDeMarcos, 'unidadDeTrabajo' | 'repositorio' | 'configuracion'>,
  ) {}

  /** Los marcos de la empresa con el ejercicio desde el que rige cada uno, y el que rige sin fila. */
  ejecutar(operador: Operador): Promise<MarcosDto> {
    const { unidadDeTrabajo, repositorio, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      marcos: (await repositorio.listar()).map(marcoADto),
      marcoPorOmision: await configuracion.marcoPorOmision(operador),
    }));
  }
}
