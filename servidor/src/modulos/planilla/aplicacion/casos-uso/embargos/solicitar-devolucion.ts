import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  DevolucionExcedeLoDevolvible,
  ResolucionInvalida,
  ResolucionNoPermiteDevolver,
  SolicitudYaPendiente,
} from '../../../dominio/embargos/errores-de-embargo.js';
import { ordenaDevolver } from '../../../dominio/embargos/resolucion.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  exigirPermisosDeEmbargos,
  RECURSO_DE_AUTORIZACIONES,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';

type Datos = {
  descuentoId: string;
  solicitud: { resolucionId: string; monto: string; motivo: string };
  vista: VistaDeDescuentos;
};

export class SolicitarDevolucion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Pide devolverle al trabajador lo retenido que una resolución ordena devolver. Otra persona la autoriza; hasta
   * entonces no se puede reintegrar nada.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, ResolucionNoPermiteDevolver, SolicitudYaPendiente o
   *   DevolucionExcedeLoDevolvible.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoValido(datos.solicitud.motivo);
    if (motivo === null) throw new ResolucionInvalida('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.solicitar({ ...datos, motivo }));
  }

  private async solicitar({ descuentoId, solicitud, motivo }: Datos & { motivo: string }) {
    const { descuentos, devoluciones, autorizaciones, auditoria } = this.dependencias;
    const ubicacion = await ubicacionDeLaOrden(descuentos, descuentoId);
    await devoluciones.bloquear(descuentoId);
    await this.exigirResolucionQueDevuelve(solicitud.resolucionId, descuentoId);
    if (await autorizaciones.hayDevolucionPendiente(descuentoId)) throw new SolicitudYaPendiente();
    const monto = await this.montoPosible(descuentoId, solicitud.monto);
    const id = Identificador.nuevo().valor;
    const { resolucionId } = solicitud;
    await autorizaciones.solicitarDevolucion({ ...ubicacion, id, resolucionId, monto, motivo });
    const creada = await autorizaciones.obtener(id);
    await auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: id,
      accion: 'crear',
      anterior: creada,
    });
    return creada!;
  }

  private async exigirResolucionQueDevuelve(resolucionId: string, descuentoId: string): Promise<void> {
    const resolucion = await this.dependencias.resoluciones.bloquear(resolucionId);
    const nombra =
      resolucion?.descuentoId === descuentoId ||
      resolucion?.otrasOrdenes.some((orden) => orden.descuentoId === descuentoId);
    if (!resolucion || resolucion.anulada || !nombra) throw new RecursoNoEncontrado('La resolución');
    if (!ordenaDevolver(resolucion)) throw new ResolucionNoPermiteDevolver();
  }

  /** Lo pedido, sin pasar de lo devolvible menos lo ya autorizado que todavía no se reintegra. */
  private async montoPosible(descuentoId: string, escrito: string): Promise<string> {
    const { devoluciones } = this.dependencias;
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(escrito) || aCentavos(escrito) <= 0) {
      throw new ResolucionInvalida('Escriba el monto como un número mayor que cero, con hasta dos decimales.');
    }
    const autorizadas = await devoluciones.autorizadas(descuentoId);
    const comprometido = autorizadas.reduce((suma, autorizada) => suma + autorizada.disponibleCentavos, 0);
    const maximo = (await devoluciones.devolvible(descuentoId)) - comprometido;
    if (aCentavos(escrito) > maximo) throw new DevolucionExcedeLoDevolvible(maximo);
    return deCentavos(aCentavos(escrito));
  }
}
