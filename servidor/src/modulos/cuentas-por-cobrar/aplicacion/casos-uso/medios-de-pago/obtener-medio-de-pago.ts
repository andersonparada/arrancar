import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MedioDePagoDto } from '../../dto/medio-de-pago.dto.js';
import type { DependenciasDeMediosDePago } from './dependencias-de-medios-de-pago.js';

export class ObtenerMedioDePago {
  constructor(private readonly dependencias: Pick<DependenciasDeMediosDePago, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, medioDePagoId: string): Promise<MedioDePagoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(medioDePagoId));
  }
}
