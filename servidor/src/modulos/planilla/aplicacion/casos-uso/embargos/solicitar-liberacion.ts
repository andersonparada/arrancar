import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ResolucionInvalida, SolicitudYaPendiente } from '../../../dominio/embargos/errores-de-embargo.js';
import { LiberacionExcedeLaLinea } from '../../../dominio/embargos/errores-de-liberacion.js';
import { montoPedido } from '../../../dominio/embargos/monto-pedido.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo, UbicacionDeOrden } from '../../puertos/puertos-de-embargos.js';
import { avisosAlPedir, type AvisoDeLiberacion } from './aviso-de-quien-fijo.js';
import {
  exigirPermisosDeEmbargos,
  RECURSO_DE_AUTORIZACIONES,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { medirLiberable } from './medir-liberable.js';
import { resolucionDeLaOrden } from './resolucion-de-la-orden.js';

type Solicitud = { resolucionId: string; lineaDeReciboId: string; monto: string; motivo: string };
type Datos = { descuentoId: string; solicitud: Solicitud; vista: VistaDeDescuentos };
type Pedido = { operador: Operador; ubicacion: UbicacionDeOrden; solicitud: Solicitud };

export type LiberacionPedida = AutorizacionDeEmbargo & { avisos: AvisoDeLiberacion[] };

export class SolicitarLiberacion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Pide liberar lo frenado de una línea con una resolución que lo permite. Otra persona la autoriza; hasta entonces el
   * dinero sigue retenido.
   * @throws EmbargosSinPermiso, MontosSinPermiso, RecursoNoEncontrado, LineaSinAprobar, SolicitudYaPendiente,
   *   LiberacionExcedeLaLinea o lo que la base diga de la resolución y de la orden.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<LiberacionPedida> {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoValido(datos.solicitud.motivo);
    if (motivo === null) throw new ResolucionInvalida('Escriba el motivo (de 10 a 300 caracteres).');
    montoPedido(datos.solicitud.monto);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const ubicacion = await ubicacionDeLaOrden(this.dependencias.descuentos, datos.descuentoId);
      return this.solicitar({ operador, ubicacion, solicitud: { ...datos.solicitud, motivo } });
    });
  }

  private async solicitar(pedido: Pedido): Promise<LiberacionPedida> {
    const { devoluciones, liberaciones, autorizaciones, auditoria } = this.dependencias;
    const { descuentoId } = pedido.ubicacion;
    await devoluciones.bloquear(descuentoId);
    if (await liberaciones.hayPendiente(pedido.solicitud.lineaDeReciboId)) throw new SolicitudYaPendiente();
    const id = await this.guardar(pedido);
    const creada = (await autorizaciones.obtener(id))!;
    await auditoria.registrar({
      recurso: RECURSO_DE_AUTORIZACIONES,
      registroId: id,
      accion: 'crear',
      anterior: creada,
    });
    return { ...creada, avisos: avisosAlPedir(pedido.operador, await liberaciones.receptorDe(descuentoId)) };
  }

  /**
   * Primero se guarda, para que la base diga lo que le falta a la orden o a la resolución; lo que pasa del máximo
   * deshace la transacción.
   */
  private async guardar({ operador, ubicacion, solicitud }: Pedido): Promise<string> {
    const { resoluciones, autorizaciones } = this.dependencias;
    const { resolucionId, lineaDeReciboId, motivo } = solicitud;
    const resolucion = await resolucionDeLaOrden(resoluciones, { resolucionId, descuentoId: ubicacion.descuentoId });
    const medida = await medirLiberable(this.dependencias, operador, { lineaDeReciboId, resolucion });
    const pedido = montoPedido(solicitud.monto);
    const id = Identificador.nuevo().valor;
    await autorizaciones.solicitar({
      ...ubicacion,
      id,
      tipo: 'liberar',
      resolucionId,
      lineaDeReciboId,
      monto: deCentavos(pedido),
      enDisputaMedido: deCentavos(medida.enDisputa),
      motivo,
    });
    if (pedido > medida.maximo) throw new LiberacionExcedeLaLinea(medida.maximo);
    return id;
  }
}
