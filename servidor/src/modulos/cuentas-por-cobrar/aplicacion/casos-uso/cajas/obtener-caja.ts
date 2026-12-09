import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaDto } from '../../dto/caja.dto.js';
import type { DependenciasDeCajas } from './dependencias-de-cajas.js';

export class ObtenerCaja {
  constructor(private readonly dependencias: Pick<DependenciasDeCajas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  ejecutar(operador: Operador, cajaId: string): Promise<CajaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(cajaId));
  }
}
