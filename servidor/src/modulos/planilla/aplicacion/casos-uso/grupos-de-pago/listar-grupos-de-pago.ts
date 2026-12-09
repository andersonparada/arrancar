import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GrupoDePagoDto } from '../../dto/grupo-de-pago.dto.js';
import type { DependenciasDeGruposDePago } from './dependencias-de-grupos-de-pago.js';

/** Los grupos de pago de la empresa, ordenados por codigo. */
export class ListarGruposDePago {
  constructor(private readonly dependencias: Pick<DependenciasDeGruposDePago, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<GrupoDePagoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
