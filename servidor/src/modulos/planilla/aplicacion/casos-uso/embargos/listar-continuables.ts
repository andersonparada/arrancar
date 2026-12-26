import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenContinuable } from '../../../dominio/embargos/continuacion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Datos = { trabajadorId: string; clase: string; vista: VistaDeDescuentos };

export class ListarContinuables {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Las órdenes de la persona que el juzgado redujo o aclaró y que la nueva puede continuar.
   * @throws EmbargosSinPermiso o MontosSinPermiso.
   */
  ejecutar(operador: Operador, { trabajadorId, clase, vista }: Datos): Promise<OrdenContinuable[]> {
    exigirPermisosDeEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.ordenes.continuables({ trabajadorId, clase }),
    );
  }
}
