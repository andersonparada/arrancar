import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import { RecepcionDeCadena } from '../../../dominio/embargos/errores-de-continuacion.js';
import { esFechaIso } from '../../../dominio/fecha-iso.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { cambiarLaOrden, motivoDelCambio, ordenPorCambiar } from './cambio-de-la-orden.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Datos = {
  descuentoId: string;
  solicitud: { fechaDeNotificacion: string; motivo: string };
  vista: VistaDeDescuentos;
};

function exigirFechaPosible(fecha: string, antes: DescuentoDto, hoy: string): void {
  if (!esFechaIso(fecha) || fecha > hoy) {
    throw new CambioDeLaOrdenInvalido('Escriba la fecha en que se recibió la orden; no puede ser futura.');
  }
  if (fecha === antes.fechaDeNotificacion) throw new CambioDeLaOrdenInvalido('La orden ya dice esa fecha.');
  const oficio = antes.orden?.oficioFecha;
  if (oficio && oficio > fecha) {
    throw new CambioDeLaOrdenInvalido('El oficio no puede ser posterior a la fecha en que se recibió.');
  }
}

export class CorregirRecepcion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Corrige la fecha en que se recibió una orden, también de una ya aplicada: con dinero sin entregar, aplicada o
   * compitiendo con otra, la autoriza otra persona y mientras tanto rige la de antes.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, CambioDeLaOrdenInvalido o SolicitudYaPendiente.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoDelCambio(datos.solicitud.motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { fechaDeNotificacion } = datos.solicitud;
      const { ubicacion, antes } = await ordenPorCambiar(this.dependencias, datos.descuentoId);
      if (await this.dependencias.ordenes.estaEncadenada(datos.descuentoId)) throw new RecepcionDeCadena();
      exigirFechaPosible(fechaDeNotificacion, antes, await this.dependencias.reloj.hoy(operador));
      const cambio = {
        ubicacion,
        antes,
        anterior: { fecha_de_notificacion: antes.fechaDeNotificacion },
        nuevo: { fecha_de_notificacion: fechaDeNotificacion },
        motivo,
      };
      return cambiarLaOrden(this.dependencias, { ...cambio, operador, vista: datos.vista });
    });
  }
}
