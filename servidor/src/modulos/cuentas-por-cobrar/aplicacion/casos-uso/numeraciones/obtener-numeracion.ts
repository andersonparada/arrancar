import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDto } from '../../dto/numeracion.dto.js';
import type { DependenciasDeNumeraciones } from './dependencias-de-numeraciones.js';
import { presentarNumeraciones } from './presentar-numeraciones.js';

type Dependencias = Pick<
  DependenciasDeNumeraciones,
  'unidadDeTrabajo' | 'consultas' | 'cajas' | 'correlativos' | 'reloj'
>;

export class ObtenerNumeracion {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, numeracionId: string): Promise<NumeracionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [numeracion] = await presentarNumeraciones(this.dependencias, operador, [
        await consultas.obtener(numeracionId),
      ]);
      return numeracion!;
    });
  }
}
