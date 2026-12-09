import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDto } from '../../dto/numeracion.dto.js';
import type { DependenciasDeNumeraciones } from './dependencias-de-numeraciones.js';
import { presentarNumeraciones } from './presentar-numeraciones.js';

type Dependencias = Pick<
  DependenciasDeNumeraciones,
  'unidadDeTrabajo' | 'consultas' | 'cajas' | 'correlativos' | 'reloj'
>;

/** Las numeraciones de la empresa, con el próximo número de las que quien pregunta puede ver. */
export class ListarNumeraciones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<NumeracionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      presentarNumeraciones(this.dependencias, operador, await consultas.listar()),
    );
  }
}
