import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DevolucionAutorizada } from '../../../dominio/embargos/devolucion.js';
import { ordenaCesar, ordenaDevolver } from '../../../dominio/embargos/resolucion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';

/** Una resolución con lo que hoy permite hacer con la orden, para que la pantalla no lo deduzca. */
export interface ResolucionDeLaOrden extends ResolucionRegistrada {
  sirveParaTerminar: boolean;
  /** Ordena cesar, pero desde una fecha que todavía no llega. */
  rigeDesdeLaFecha: string | null;
  sirveParaDevolver: boolean;
}

export interface ResumenDeResoluciones {
  resoluciones: ResolucionDeLaOrden[];
  /** Lo más que hoy se puede pedir devolver al trabajador. */
  porSolicitar: string;
  /** Lo más que quien pregunta puede reintegrar de una vez con una devolución que autorizó otra persona. */
  porReintegrar: string;
  /** Hay una devolución sin usar que solo la puede registrar otra persona, porque la autorizó quien pregunta. */
  autorizadoPorUsted: boolean;
}

type Datos = { descuentoId: string; vista: VistaDeDescuentos };

function conLoQuePermite(resolucion: ResolucionRegistrada, hoy: string): ResolucionDeLaOrden {
  const desde = resolucion.dejaDeRetenerDesde;
  const rigeDespues = ordenaCesar(resolucion) && desde !== null && desde > hoy;
  return {
    ...resolucion,
    sirveParaTerminar: ordenaCesar(resolucion) && !rigeDespues,
    rigeDesdeLaFecha: rigeDespues ? desde : null,
    sirveParaDevolver: ordenaDevolver(resolucion),
  };
}

function cifras(autorizadas: readonly DevolucionAutorizada[], devolvible: number, usuarioId: string) {
  const comprometido = autorizadas.reduce((suma, autorizada) => suma + autorizada.disponibleCentavos, 0);
  const libres = autorizadas.filter((autorizada) => autorizada.disponibleCentavos > 0);
  const ajenas = libres.filter((autorizada) => autorizada.resueltaPor !== usuarioId);
  const mayor = Math.max(0, ...ajenas.map((autorizada) => autorizada.disponibleCentavos));
  return {
    porSolicitar: deCentavos(Math.max(0, devolvible - comprometido)),
    porReintegrar: deCentavos(Math.max(0, Math.min(mayor, devolvible))),
    autorizadoPorUsted: ajenas.length === 0 && libres.length > 0,
  };
}

export class ListarResoluciones {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Las resoluciones que nombran la orden y lo que hoy se puede devolver de ella.
   * @throws EmbargosSinPermiso, MontosSinPermiso o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, { descuentoId, vista }: Datos): Promise<ResumenDeResoluciones> {
    exigirPermisosDeEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, resoluciones, devoluciones, reloj } = this.dependencias;
      await ubicacionDeLaOrden(descuentos, descuentoId);
      const hoy = await reloj.hoy(operador);
      const todas = await resoluciones.deLaOrden(descuentoId);
      const autorizadas = await devoluciones.autorizadas(descuentoId);
      const devolvible = await devoluciones.devolvible(descuentoId);
      return {
        resoluciones: todas.map((resolucion) => conLoQuePermite(resolucion, hoy)),
        ...cifras(autorizadas, devolvible, operador.usuarioId),
      };
    });
  }
}
