import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LaborDto, VistaDeLabores } from '../../dto/labor.dto.js';
import { laboresVisibles, laborVisible, type DependenciasDeLabores } from './dependencias-de-labores.js';

export class ListarLabores {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  ejecutar(operador: Operador, vista: VistaDeLabores): Promise<LaborDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      laboresVisibles(this.dependencias, operador, { labores: await this.dependencias.consultas.listar(), vista }),
    );
  }
}

export class ObtenerLabor {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** @throws RecursoNoEncontrado */
  ejecutar(operador: Operador, laborId: string, vista: VistaDeLabores): Promise<LaborDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      laborVisible(this.dependencias, operador, { laborId, vista }),
    );
  }
}
