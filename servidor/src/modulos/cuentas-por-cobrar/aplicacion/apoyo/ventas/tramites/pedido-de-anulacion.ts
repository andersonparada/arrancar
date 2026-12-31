import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { emitidoEn } from '../../../../dominio/documento-por-certificar.js';
import {
  exigirPermisoDelMomento,
  type Anulacion,
  type Autorizada,
  type EjecucionDeLaAnulacion,
  type PedidoDeEjecucion,
  type RevisionDeLaAnulacion,
} from '../anulacion/ejecucion-de-la-anulacion.js';
import { RECURSO_DE_TRAMITES, type DependenciasDeTramites } from './dependencias-de-tramites.js';
import { avisarSiEsDelPasado } from './avisar-si-es-del-pasado.js';
import { huellaDelDinero } from './huella-del-dinero.js';
import { revisarElPlazo } from './revisar-el-plazo.js';

export const AVISO_DE_ANULACION_PEDIDA =
  'La anulación se pidió al certificador. La venta se anulará, con su dinero y su mercadería, cuando la SAT confirme.';

/** Deshace el ensayo de la anulación. */
class EnsayoTerminado extends Error {}

/**
 * Pide anular la factura del certificador (§8.4-1): revisa todo lo que se revisaría al anular, gasta las
 * autorizaciones, guarda lo autorizado y encola la anulación. No mueve dinero, mercadería ni libros.
 */
export class PedidoDeAnulacionCertificada {
  constructor(
    private readonly dependencias: DependenciasDeTramites,
    private readonly ejecucion: EjecucionDeLaAnulacion,
  ) {}

  /** @returns los avisos para quien pide. */
  async pedir(pedido: PedidoDeEjecucion, asignaciones: AsignacionesDelUsuario): Promise<string[]> {
    const anulacion = await this.ejecucion.preparar(pedido);
    const delPasado = exigirPermisoDelMomento(anulacion, asignaciones);
    const avisos = await revisarElPlazo(this.dependencias, anulacion);
    const revision = await this.ejecucion.revisar(anulacion);
    const autorizada = await this.ejecucion.autorizar(anulacion, { delPasado, sinCaja: revision.sinCaja });
    await this.ensayar(anulacion, revision, autorizada);
    await this.guardar(anulacion, revision, autorizada);
    await avisarSiEsDelPasado(this.dependencias, anulacion);
    return [AVISO_DE_ANULACION_PEDIDA, ...avisos];
  }

  /** Corre la anulación entera y la deshace: lo que no se podría hacer al confirmar se dice antes de pedirla. */
  private async ensayar(anulacion: Anulacion, revision: RevisionDeLaAnulacion, autorizada: Autorizada) {
    try {
      await this.dependencias.unidadDeTrabajo.aislar(async () => {
        await this.ejecucion.ejecutar(anulacion, revision, autorizada);
        throw new EnsayoTerminado();
      });
    } catch (error) {
      if (!(error instanceof EnsayoTerminado)) throw error;
    }
  }

  private async guardar(anulacion: Anulacion, revision: RevisionDeLaAnulacion, autorizada: Autorizada) {
    const { operador, venta, solicitud, motivo, hoy } = anulacion;
    const { tramites, anulaciones, auditoria, ahora } = this.dependencias;
    const datos = { solicitud, ...autorizada, huellaDelDinero: huellaDelDinero(anulacion, revision) };
    const anuladoEn = emitidoEn(hoy, ahora());
    const solicitudId = await anulaciones.pedir(operador, { ventaId: venta.id, motivo, anuladoEn });
    const tramiteId = await tramites.crear({
      ...{ ventaId: venta.id, cajaId: venta.cajaId, claseDeCaja: venta.claseDeCaja, clase: 'anular_venta' },
      ...{ motivo, datos, autorizacionId: solicitud.autorizacionId, solicitudId },
    });
    const { autorizadorId } = autorizada;
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_TRAMITES, registroId: tramiteId, accion: 'crear', motivo },
      anterior: {
        ...{ ventaId: venta.id, solicitudId },
        ...{ autorizadaPor: autorizadorId, autoaprobada: autorizadorId === operador.usuarioId },
      },
    });
  }
}
