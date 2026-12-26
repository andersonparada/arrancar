import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { medirLiberable } from './medir-liberable.js';
import { resolucionDeLaOrden } from './resolucion-de-la-orden.js';

type Datos = { descuentoId: string; resolucionId: string; lineaDeReciboId: string; vista: VistaDeDescuentos };

/** Lo más que hoy se puede pedir liberar de una línea con una resolución, para saberlo antes de pedirlo. */
export class VerLoLiberable {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado o LineaSinAprobar. */
  ejecutar(operador: Operador, { descuentoId, resolucionId, lineaDeReciboId, vista }: Datos) {
    exigirPermisosDeEmbargos(vista);
    const { unidadDeTrabajo, descuentos, resoluciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await ubicacionDeLaOrden(descuentos, descuentoId);
      const resolucion = await resolucionDeLaOrden(resoluciones, { resolucionId, descuentoId });
      const { maximo } = await medirLiberable(this.dependencias, operador, { lineaDeReciboId, resolucion });
      return { maximo: deCentavos(maximo) };
    });
  }
}
