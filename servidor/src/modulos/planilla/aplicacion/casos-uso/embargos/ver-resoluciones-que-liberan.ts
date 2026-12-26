import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LineaSinAprobar } from '../../../dominio/embargos/errores-de-liberacion.js';
import { resolucionesQueLiberan } from '../../../dominio/embargos/resolucion-que-libera.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';

type Datos = { descuentoId: string; lineaDeReciboId: string; vista: VistaDeDescuentos };

/** Cuáles resoluciones de la orden permiten liberar una línea, para no ofrecer las demás. */
export class VerResolucionesQueLiberan {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado o LineaSinAprobar. */
  ejecutar(operador: Operador, { descuentoId, lineaDeReciboId, vista }: Datos): Promise<{ resolucionIds: string[] }> {
    exigirPermisosDeEmbargos(vista);
    const { unidadDeTrabajo, descuentos, resoluciones, retenciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await ubicacionDeLaOrden(descuentos, descuentoId);
      const { personas } = await retenciones.leer({ conEmbargos: true });
      const linea = personas.flatMap(({ lineas }) => lineas).find((otra) => otra.lineaId === lineaDeReciboId);
      if (!linea) throw new LineaSinAprobar();
      const deLaOrden = await resoluciones.deLaOrden(descuentoId);
      return { resolucionIds: resolucionesQueLiberan(deLaOrden, { ...linea, descuentoId }) };
    });
  }
}
