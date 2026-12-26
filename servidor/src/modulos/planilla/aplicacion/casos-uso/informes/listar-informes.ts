import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { InformeDto } from '../../dto/informe.dto.js';
import { ubicacionDeLaOrden } from '../embargos/dependencias-de-embargos.js';
import { aInformeDto, exigirVerEmbargos, type DependenciasDeInformes } from './dependencias-de-informes.js';

export class ListarInformes {
  constructor(private readonly dependencias: DependenciasDeInformes) {}

  /** @throws EmbargosSinPermiso o RecursoNoEncontrado. */
  ejecutar(operador: Operador, datos: { descuentoId: string; vista: VistaDeDescuentos }): Promise<InformeDto[]> {
    exigirVerEmbargos(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, informes } = this.dependencias;
      await ubicacionDeLaOrden(descuentos, datos.descuentoId);
      return (await informes.deLaOrden(datos.descuentoId)).map(aInformeDto);
    });
  }
}
