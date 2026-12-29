import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PreguntaDeCostos } from '../../puertos/pregunta-de-costos.js';

export interface DependenciasDeLaPregunta {
  unidadDeTrabajo: UnidadDeTrabajo;
  pregunta: PreguntaDeCostos;
}

export class ConsultarPreguntaDeCostos {
  constructor(private readonly dependencias: DependenciasDeLaPregunta) {}

  ejecutar(operador: Operador): Promise<{ preguntar: boolean }> {
    const { unidadDeTrabajo, pregunta } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      preguntar: (await pregunta.llevaContabilidad(operador)) && !(await pregunta.contestada(operador)),
    }));
  }
}
