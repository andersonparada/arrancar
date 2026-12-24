import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { resolucionValida, yaLevanta, type DatosDeResolucion } from '../../../dominio/embargos/resolucion.js';
import { ResolucionInvalida } from '../../../dominio/embargos/errores-de-embargo.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ResolucionRegistrada, UbicacionDeOrden } from '../../puertos/puertos-de-embargos.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { formaDeTerminar, type FormaDeTerminar } from './forma-de-terminar.js';

type Datos = {
  descuentoId: string;
  solicitud: DatosDeResolucion & Pick<ResolucionRegistrada, 'favoreceAEsta' | 'otrasOrdenes'>;
  vista: VistaDeDescuentos;
};

export class RegistrarResolucion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Registra lo que comunicó el juzgado desde la ficha de una orden, con las demás órdenes que nombra. No mueve dinero ni
   * cambia la orden. Queda en la auditoría. Si es un levantamiento que ya rige, `terminacion` dice cómo terminar la
   * orden en el mismo paso: hasta que se termine, la planilla la sigue reteniendo.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado o ResolucionInvalida.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const resolucion = await this.registrar(operador, datos);
      return { ...resolucion, terminacion: await this.terminacion(operador, resolucion) };
    });
  }

  private async terminacion(operador: Operador, resolucion: ResolucionRegistrada): Promise<FormaDeTerminar | null> {
    if (!yaLevanta(resolucion, await this.dependencias.reloj.hoy(operador))) return null;
    return formaDeTerminar(this.dependencias, resolucion.descuentoId);
  }

  private async registrar(operador: Operador, { descuentoId, solicitud }: Datos): Promise<ResolucionRegistrada> {
    const { reloj, resoluciones, auditoria } = this.dependencias;
    const { otrasOrdenes, favoreceAEsta, ...escrito } = solicitud;
    await this.bloquear(descuentoId, { favoreceAEsta, otrasOrdenes });
    const ubicaciones = await this.ubicar(descuentoId, otrasOrdenes);
    const resolucion: ResolucionRegistrada = {
      ...resolucionValida(escrito, await reloj.hoy(operador)),
      id: Identificador.nuevo().valor,
      descuentoId,
      anulada: false,
      motivoDeAnulacion: null,
      favoreceAEsta,
      otrasOrdenes,
    };
    await resoluciones.agregar(resolucion, ubicaciones);
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: descuentoId,
      accion: 'crear',
      anterior: { resolucion },
    });
    return resolucion;
  }

  /** El candado antes que nada: una orden de no pagar no se cruza con el pago que debe detener. */
  private bloquear(
    descuentoId: string,
    { favoreceAEsta, otrasOrdenes }: Pick<ResolucionRegistrada, 'favoreceAEsta' | 'otrasOrdenes'>,
  ): Promise<void> {
    if ((favoreceAEsta !== null) !== otrasOrdenes.length > 0) {
      throw new ResolucionInvalida('Diga si favorece a esta orden solo cuando nombra otras.');
    }
    return this.dependencias.solicitudes.reglas.bloquear(descuentoId, ...otrasOrdenes.map((otra) => otra.descuentoId));
  }

  /** La orden de la ficha y las que nombra, todas de la misma persona. */
  private async ubicar(descuentoId: string, otras: ResolucionRegistrada['otrasOrdenes']): Promise<UbicacionDeOrden[]> {
    const { descuentos, consultas } = this.dependencias;
    const ids = [descuentoId, ...otras.map((otra) => otra.descuentoId)];
    if (new Set(ids).size !== ids.length) throw new ResolucionInvalida('Cada orden se nombra una sola vez.');
    const ubicaciones: UbicacionDeOrden[] = [];
    for (const id of ids) ubicaciones.push(await ubicacionDeLaOrden(descuentos, id));
    const personas = new Set<string>();
    for (const id of ids) personas.add((await consultas.obtener(id)).trabajadorId);
    if (personas.size > 1) throw new ResolucionInvalida('Las órdenes que nombra deben ser de la misma persona.');
    return ubicaciones;
  }
}
