import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ResolucionInvalida, SolicitudYaPendiente } from '../../../dominio/embargos/errores-de-embargo.js';
import { ReasignacionExcedeLaLinea } from '../../../dominio/embargos/errores-de-liberacion.js';
import { montoPedido } from '../../../dominio/embargos/monto-pedido.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo, UbicacionDeOrden } from '../../puertos/puertos-de-embargos.js';
import {
  exigirPermisosDeEmbargos,
  RECURSO_DE_AUTORIZACIONES,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { medirReasignable } from './medir-reasignable.js';
import { resolucionDeLaOrden } from './resolucion-de-la-orden.js';

type Solicitud = {
  resolucionId: string;
  lineaDeReciboId: string;
  ordenDestinoId: string;
  monto: string;
  motivo: string;
};
type Datos = { descuentoId: string; solicitud: Solicitud; vista: VistaDeDescuentos };
type Pedido = { operador: Operador; ubicacion: UbicacionDeOrden; solicitud: Solicitud };

export class SolicitarReasignacion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Pide pasar lo retenido por una línea a la orden que una resolución favorece. Otra persona lo autoriza; hasta
   * entonces el dinero sigue donde está.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, LineaSinAprobar, SolicitudYaPendiente,
   *   ReasignacionNoCorresponde, ReasignacionExcedeLaLinea o lo que la base diga de la resolución y de las órdenes.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<AutorizacionDeEmbargo> {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoValido(datos.solicitud.motivo);
    if (motivo === null) throw new ResolucionInvalida('Escriba el motivo (de 10 a 300 caracteres).');
    montoPedido(datos.solicitud.monto);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const ubicacion = await ubicacionDeLaOrden(this.dependencias.descuentos, datos.descuentoId);
      return this.solicitar({ operador, ubicacion, solicitud: { ...datos.solicitud, motivo } });
    });
  }

  private async solicitar(pedido: Pedido): Promise<AutorizacionDeEmbargo> {
    const { reglas, liberaciones, autorizaciones, auditoria } = this.dependencias;
    await reglas.bloquear(pedido.ubicacion.descuentoId, pedido.solicitud.ordenDestinoId);
    if (await liberaciones.hayPendiente(pedido.solicitud.lineaDeReciboId)) throw new SolicitudYaPendiente();
    const id = await this.guardar(pedido);
    const creada = (await autorizaciones.obtener(id))!;
    await auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: id,
      accion: 'crear',
      anterior: creada,
    });
    return creada;
  }

  /** Primero se guarda, para que la base diga qué le falta; lo que pasa del máximo deshace la transacción. */
  private async guardar({ operador, ubicacion, solicitud }: Pedido): Promise<string> {
    const { resoluciones, autorizaciones } = this.dependencias;
    const { resolucionId, lineaDeReciboId, ordenDestinoId, motivo } = solicitud;
    const resolucion = await resolucionDeLaOrden(resoluciones, { resolucionId, descuentoId: ubicacion.descuentoId });
    const pedido = montoPedido(solicitud.monto);
    const id = Identificador.nuevo().valor;
    await autorizaciones.solicitar({
      ...ubicacion,
      id,
      tipo: 'reasignar',
      resolucionId,
      lineaDeReciboId,
      ordenDestinoId,
      monto: deCentavos(pedido),
      motivo,
    });
    const traslado = { lineaDeReciboId, destinoId: ordenDestinoId, resolucion };
    const maximo = await medirReasignable(this.dependencias, operador, traslado);
    if (pedido > maximo) throw new ReasignacionExcedeLaLinea(maximo);
    return id;
  }
}
