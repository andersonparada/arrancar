import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { destinosDeLaResolucion } from '../../../dominio/embargos/destinos-de-la-resolucion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { medirReasignable } from './medir-reasignable.js';

type Datos = { descuentoId: string; lineaDeReciboId: string; vista: VistaDeDescuentos };

export interface TrasladoPosible {
  resolucionId: string;
  ordenDestinoId: string;
  expediente: string | null;
  /** Nulo si el caso todavía no se puede pasar a esa orden. */
  maximo: string | null;
}

/** A qué órdenes se puede pasar lo retenido de una línea según las resoluciones de su orden, y cuánto. */
export class VerLoReasignable {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado o LineaSinAprobar. */
  ejecutar(operador: Operador, { descuentoId, lineaDeReciboId, vista }: Datos): Promise<TrasladoPosible[]> {
    exigirPermisosDeEmbargos(vista);
    const { unidadDeTrabajo, descuentos, resoluciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await ubicacionDeLaOrden(descuentos, descuentoId);
      const posibles: TrasladoPosible[] = [];
      for (const resolucion of await resoluciones.deLaOrden(descuentoId)) {
        for (const destinoId of destinosDeLaResolucion(resolucion, descuentoId)) {
          posibles.push(await this.posible(operador, { lineaDeReciboId, destinoId, resolucion }));
        }
      }
      return posibles;
    });
  }

  private async posible(
    operador: Operador,
    pedido: { lineaDeReciboId: string; destinoId: string; resolucion: ResolucionRegistrada },
  ): Promise<TrasladoPosible> {
    const { destinoId, resolucion } = pedido;
    const orden = await this.dependencias.consultas.obtener(destinoId);
    const maximo = await medirReasignable(this.dependencias, operador, pedido).catch((error: unknown) => {
      if (error instanceof ErrorEsperado && error.codigo === 'reasignacion_no_corresponde') return null;
      throw error;
    });
    return {
      resolucionId: resolucion.id,
      ordenDestinoId: destinoId,
      expediente: orden.expediente,
      maximo: maximo === null ? null : deCentavos(maximo),
    };
  }
}
