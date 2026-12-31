import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { DevolucionYaPedida } from '../../../../dominio/camino-de-devolucion.js';
import { AnulacionYaPedida } from '../../../../dominio/tramite-fel.js';
import type { SolicitudDeAnulacion } from '../../../dto/venta.dto.js';
import type { TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import { cerrarLasNotasRechazadas } from '../../devoluciones-de-venta/certificada/cerrar-las-notas-rechazadas.js';
import { exigirPermisoDelMomento, EjecucionDeLaAnulacion } from '../anulacion/ejecucion-de-la-anulacion.js';
import { RECURSO_DE_TRAMITES, type DependenciasDeTramites } from './dependencias-de-tramites.js';
import { PedidoDeAnulacionCertificada } from './pedido-de-anulacion.js';
import { prepararLaCertificada } from './preparar-la-certificada.js';

interface Terminacion {
  operador: Operador;
  solicitud: SolicitudDeAnulacion;
  asignaciones: AsignacionesDelUsuario;
  tramite: TramiteFel;
}

/** Anular una venta certificada: pedirlo o, si la SAT ya anuló y quedó algo pendiente, terminarlo. */
export class TramiteDeAnulacion {
  private readonly ejecucion: EjecucionDeLaAnulacion;
  private readonly pedido: PedidoDeAnulacionCertificada;

  constructor(private readonly dependencias: DependenciasDeTramites) {
    this.ejecucion = new EjecucionDeLaAnulacion(dependencias);
    this.pedido = new PedidoDeAnulacionCertificada(dependencias, this.ejecucion);
  }

  /** @throws AnulacionYaPedida y las de revisar y autorizar una anulación. */
  async pedir(
    operador: Operador,
    solicitud: SolicitudDeAnulacion,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<string[]> {
    const tramite = await this.dependencias.tramites.vivoDeLaVenta(solicitud.ventaId);
    // La venta espera una nota de crédito: hasta que termine no se anula.
    if (tramite && tramite.clase !== 'anular_venta') throw new DevolucionYaPedida();
    if (tramite?.estado === 'por_completar') {
      return this.terminar({ operador, solicitud, asignaciones, tramite });
    }
    if (tramite) await this.soltarElAbandonado(operador, tramite);
    await this.cerrarLoRechazado(operador, solicitud.ventaId);
    const pedido = await prepararLaCertificada(this.dependencias, operador, solicitud);
    return this.pedido.pedir(pedido, asignaciones);
  }

  /** Con la venta por anular ya no se repiten sus notas rechazadas, y la anulación anterior se pide otra vez. */
  private async cerrarLoRechazado(operador: Operador, ventaId: string): Promise<void> {
    const { tramites, notasDeDevolucion, notasDeVenta, facturasDeLasNotas, anulaciones } = this.dependencias;
    await cerrarLasNotasRechazadas({ tramites, notas: notasDeDevolucion }, operador, ventaId);
    for (const nota of await notasDeVenta.deLaVenta(ventaId)) {
      if (nota.estado === 'rechazada') await facturasDeLasNotas.cerrar(operador, nota.id);
    }
    await anulaciones.atenderRechazadas(operador, ventaId);
  }

  /** La solicitud que se canceló sin salir no contesta: el trámite se cierra y se puede pedir otro. */
  private async soltarElAbandonado(operador: Operador, { id, solicitudId }: TramiteFel): Promise<void> {
    const { anulaciones, tramites } = this.dependencias;
    if (!(await anulaciones.seCancelo(operador, solicitudId!))) throw new AnulacionYaPedida();
    await tramites.anotar(id, { estado: 'rechazado', porQueFalta: 'La solicitud se canceló sin haber salido.' });
  }

  /**
   * La factura ya está anulada: con otra autorización se devuelve el dinero y la mercadería sobre lo que hay ahora.
   */
  private async terminar({ operador, solicitud, asignaciones, tramite }: Terminacion): Promise<string[]> {
    const pedido = await prepararLaCertificada(this.dependencias, operador, solicitud);
    const anulacion = await this.ejecucion.preparar({ ...pedido, motivo: tramite.motivo, factura: null });
    const delPasado = exigirPermisoDelMomento(anulacion, asignaciones);
    // Sin caja, la huella de la autorización lleva el motivo con que se pidió ahora; el que queda es el del trámite.
    const revision = await this.ejecucion.revisar({ ...anulacion, motivo: solicitud.motivo });
    const autorizada = await this.ejecucion.autorizar(anulacion, { delPasado, sinCaja: revision.sinCaja });
    const avisos = await this.ejecucion.ejecutar(anulacion, revision, autorizada);
    await this.cerrar(tramite, autorizada.autorizadorId);
    return avisos;
  }

  private async cerrar({ id, motivo, porQueFalta }: TramiteFel, autorizadaPor: string): Promise<void> {
    const { tramites, auditoria, ahora } = this.dependencias;
    await tramites.anotar(id, {
      estado: 'hecho',
      porQueFalta: null,
      dineroHechoEn: ahora(),
      mercaderiaHechaEn: ahora(),
    });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_TRAMITES, registroId: id, accion: 'anular', motivo },
      anterior: { estado: 'por_completar', porQueFalta, autorizadaPor },
    });
  }
}
