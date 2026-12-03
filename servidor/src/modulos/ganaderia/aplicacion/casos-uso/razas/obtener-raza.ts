import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RazaDto } from '../../dto/raza.dto.js';
import type { DependenciasDeRazas } from './dependencias-de-razas.js';

export class ObtenerRaza {
  constructor(private readonly dependencias: Pick<DependenciasDeRazas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, razaId: string): Promise<RazaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(razaId));
  }
}
