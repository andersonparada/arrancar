import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Solicitud } from '../../../dominio/solicitud.js';
import { exigirPendiente, revisarAprobacion } from '../../control-de-aprobacion.js';
import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import { solicitudBloqueada, type DependenciasDeResolucion } from './dependencias-de-resolucion.js';
import { fichaDeSolicitud, type PedidoSobreUnaSolicitud } from './ficha-de-solicitud.js';

/**
 * Suma la aprobación de quien la da. Cuando llega a las que pide el nivel, registra en la misma transacción el cheque,
 * la nota o la transferencia con los casos de uso de siempre: si eso falla (sobregiro, mes conciliado), la aprobación
 * también se deshace y quien aprueba ve el error (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §3.5).
 */
export class AprobarSolicitud {
  constructor(private readonly dependencias: DependenciasDeResolucion) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws SolicitudYaResuelta, SuperaccesoNoAprueba, AprobadorEsElSolicitante o YaAprobada.
   * @throws ChequeraSinChequesDisponibles y lo que daría registrar el pago: fondos, mes conciliado, cuentas inactivas.
   */
  ejecutar(pedido: PedidoSobreUnaSolicitud): Promise<SolicitudConAccionesDto> {
    const { operador, solicitudId } = pedido;
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = await solicitudBloqueada(repositorio, solicitudId);
      exigirPendiente(solicitud.instantanea());
      const previos = await repositorio.aprobadoresDe(solicitudId);
      const { completa } = revisarAprobacion(solicitud.instantanea(), { operador, previos });
      await repositorio.agregarAprobacion(solicitudId, operador.usuarioId);
      if (completa) await this.ejecutarYCerrar(operador, solicitud);
      return fichaDeSolicitud(consultas, solicitudId, pedido);
    });
  }

  private async ejecutarYCerrar(operador: Operador, solicitud: Solicitud) {
    const { ejecutor, reloj, repositorio } = this.dependencias;
    const propiedades = solicitud.instantanea();
    const hoy = await reloj.hoy(operador);
    const destino = await ejecutor.ejecutar(operador, propiedades, propiedades.fecha > hoy ? propiedades.fecha : hoy);
    solicitud.resolverComoAprobada(operador.usuarioId, destino);
    await repositorio.guardar(solicitud);
  }
}
