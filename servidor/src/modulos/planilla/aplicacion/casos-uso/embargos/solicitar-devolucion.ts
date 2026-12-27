import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  DevolucionExcedeLoDevolvible,
  ResolucionInvalida,
  ResolucionNoPermiteDevolver,
  SolicitudYaPendiente,
} from '../../../dominio/embargos/errores-de-embargo.js';
import { lineasDevolviblesPorResolucion } from '../../../dominio/embargos/devolucion-por-resolucion.js';
import {
  deUnSoloBeneficiario,
  repartirLaDevolucion,
  totalDevolvible,
} from '../../../dominio/embargos/lineas-por-devolver.js';
import { montoPedido } from '../../../dominio/embargos/monto-pedido.js';
import { ordenaDevolver, superadaParaDevolver } from '../../../dominio/embargos/resolucion.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { guardarLaDevolucion } from './guardar-la-devolucion.js';
import { retencionesDeLaOrden } from './medir-lo-de-mas.js';
import { resolucionDeLaOrden } from './resolucion-de-la-orden.js';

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
    const { descuentos, devoluciones, autorizaciones } = this.dependencias;
    const ubicacion = await ubicacionDeLaOrden(descuentos, descuentoId);
    await devoluciones.bloquear(descuentoId);
    await this.exigirResolucionQueDevuelve(solicitud.resolucionId, descuentoId);
    if (await autorizaciones.hayPendiente(descuentoId, 'devolver')) throw new SolicitudYaPendiente();
    const lineas = await this.lineasPosibles(descuentoId, solicitud.monto);
    const { resolucionId } = solicitud;
    return guardarLaDevolucion(this.dependencias, { ...ubicacion, tipo: 'devolver', resolucionId, motivo }, lineas);
  }

  private async exigirResolucionQueDevuelve(resolucionId: string, descuentoId: string): Promise<void> {
    const resolucion = await resolucionDeLaOrden(this.dependencias.resoluciones, { resolucionId, descuentoId });
    if (!ordenaDevolver(resolucion)) throw new ResolucionNoPermiteDevolver();
    const todas = await this.dependencias.resoluciones.deLaOrden(descuentoId);
    if (superadaParaDevolver(todas, { resolucionId, descuentoId }))
      throw ResolucionNoPermiteDevolver.porOtraPosterior();
  }

  /** Lo pedido, repartido en las líneas que la resolución puede devolver. */
  private async lineasPosibles(descuentoId: string, escrito: string) {
    const pedido = montoPedido(escrito);
    const { persona, beneficiarioDe } = await retencionesDeLaOrden(this.dependencias, descuentoId);
    const posibles = persona ? lineasDevolviblesPorResolucion(persona, descuentoId) : [];
    const suyas = deUnSoloBeneficiario(posibles, beneficiarioDe);
    const maximo = totalDevolvible(suyas);
    if (pedido > maximo) {
      const porOtra = await this.dependencias.devoluciones.retenidoPorOtraOrden(descuentoId);
      throw new DevolucionExcedeLoDevolvible(maximo, porOtra);
    }
    return repartirLaDevolucion(suyas, pedido);
  }
}
