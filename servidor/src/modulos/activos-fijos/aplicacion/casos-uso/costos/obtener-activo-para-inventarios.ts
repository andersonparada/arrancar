import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ActivoParaInventarios } from '../../../../core/contratos/activos-fijos-inventarios.contratos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ActivoId } from '../../../dominio/activo.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';

export class ObtenerActivoParaInventarios {
  constructor(private readonly dependencias: Pick<DependenciasDeCostos, 'unidadDeTrabajo' | 'repositorio'>) {}

  /**
   * Atiende la orden `activos-fijos.obtener_activo` (INV-AF): el código, la descripción y el estado del activo para que
   * Inventarios valide y muestre el destino de una salida; `null` si no existe en la empresa.
   */
  ejecutar(operador: Operador, { activoId }: { activoId: string }): Promise<ActivoParaInventarios | null> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const activo = await repositorio.buscar(Identificador.desde(activoId) as ActivoId);
      if (!activo) return null;
      const { codigo, descripcion, estado } = activo.instantanea();
      return { activoId, codigo, descripcion, estado };
    });
  }
}
