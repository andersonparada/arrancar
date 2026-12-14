import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GrupoDePagoDto } from '../../dto/grupo-de-pago.dto.js';
import type { DependenciasDeGruposDePago } from './dependencias-de-grupos-de-pago.js';

export class ObtenerGrupoDePago {
  constructor(private readonly dependencias: Pick<DependenciasDeGruposDePago, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, grupoDePagoId: string): Promise<GrupoDePagoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(grupoDePagoId));
  }
}
