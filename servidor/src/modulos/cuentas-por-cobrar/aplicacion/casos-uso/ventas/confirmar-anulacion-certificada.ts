import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { CambioLoAutorizado } from '../../../dominio/tramite-fel.js';
import {
  EjecucionDeLaAnulacion,
  type Autorizada,
  type PedidoDeEjecucion,
} from '../../apoyo/ventas/anulacion/ejecucion-de-la-anulacion.js';
import { RECURSO_DE_LA_SOLICITUD } from '../../apoyo/ventas/certificador/certificacion-de-la-venta.js';
import { AnulacionDeLaFacturaDeVenta } from '../../apoyo/ventas/con-factura/anulacion-de-la-factura.js';
import {
  RECURSO_DE_TRAMITES,
  type DependenciasDeTramites,
} from '../../apoyo/ventas/tramites/dependencias-de-tramites.js';
import { huellaDelDinero } from '../../apoyo/ventas/tramites/huella-del-dinero.js';
import { prepararLaCertificada } from '../../apoyo/ventas/tramites/preparar-la-certificada.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { TramiteFel } from '../../puertos/puertos-de-tramites-fel.js';

/**
 * La respuesta del certificador a una anulación pedida (§8.4-2). Confirmada, se ejecuta exactamente lo autorizado; si el
 * turno, el efectivo o la mercadería ya no lo permiten, la factura igual queda anulada (lo cobrado, a favor del cliente)
 * y el trámite, por completar. Rechazada, no se toca nada. Repetir el aviso no repite.
 */
export class ConfirmarAnulacionCertificada extends CasoDeUsoConFuncion<SolicitudResuelta, void> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Ejecuta una anulación que ya se autorizó al pedirla.'));
  private readonly ejecucion: EjecucionDeLaAnulacion;
  private readonly facturas: AnulacionDeLaFacturaDeVenta;

  constructor(private readonly dependencias: DependenciasDeTramites) {
    super(dependencias.guardia);
    this.ejecucion = new EjecucionDeLaAnulacion(dependencias);
    this.facturas = new AnulacionDeLaFacturaDeVenta(dependencias);
  }

  protected async correr(operador: Operador, aviso: SolicitudResuelta): Promise<void> {
    if (aviso.recurso !== RECURSO_DE_LA_SOLICITUD || aviso.operacion !== 'anular') return;
    // La venta primero: es el mismo orden de candados que al pedirla.
    await this.dependencias.ventas.bloquearParaAnular(aviso.documentoId);
    const tramite = await this.dependencias.tramites.vivoDeLaVenta(aviso.documentoId);
    if (tramite?.solicitudId === aviso.solicitudId && tramite.estado === 'en_tramite') {
      await this.resolver(operador, aviso, tramite);
    }
    aviso.acusarRecibo();
  }

  private async resolver(operador: Operador, aviso: SolicitudResuelta, tramite: TramiteFel): Promise<void> {
    if (aviso.resultado === 'rechazada') return this.rechazar(tramite, aviso.motivoDeRechazo);
    const pedido: PedidoDeEjecucion = {
      ...(await prepararLaCertificada(this.dependencias, operador, tramite.datos.solicitud)),
      motivo: tramite.motivo,
      motivoDelMesDeclarado: aviso.motivoDelMesDeclarado,
    };
    const porQueFalta = await this.ejecutarLoAutorizado(pedido, tramite);
    const { tramites, ahora } = this.dependencias;
    const fiscalHechoEn = ahora();
    if (porQueFalta === null) {
      const hechos = { dineroHechoEn: fiscalHechoEn, mercaderiaHechaEn: fiscalHechoEn };
      return tramites.anotar(tramite.id, { estado: 'hecho', fiscalHechoEn, ...hechos });
    }
    await this.anularSoloLaFactura(pedido);
    await tramites.anotar(tramite.id, { estado: 'por_completar', porQueFalta, fiscalHechoEn });
  }

  /** @returns `null` si se hizo todo; si no se pudo, por qué, sin haber cambiado nada. */
  private async ejecutarLoAutorizado(pedido: PedidoDeEjecucion, tramite: TramiteFel): Promise<string | null> {
    try {
      await this.dependencias.unidadDeTrabajo.aislar(async () => {
        const anulacion = await this.ejecucion.preparar(pedido);
        const revision = await this.ejecucion.revisar(anulacion);
        this.exigirLoAutorizado(tramite, huellaDelDinero(anulacion, revision));
        await this.ejecucion.ejecutar(anulacion, revision, autorizadaEn(tramite));
      });
      return null;
    } catch (error) {
      if (!(error instanceof ErrorEsperado)) throw error;
      return error.message;
    }
  }

  private exigirLoAutorizado({ datos }: TramiteFel, huella: string): void {
    if (huella !== datos.huellaDelDinero) throw new CambioLoAutorizado();
  }

  /** Lo fiscal primero: lo cobrado queda a favor del cliente, y el libro, el IVA y el cargo se anulan. */
  private async anularSoloLaFactura(pedido: PedidoDeEjecucion): Promise<void> {
    const { operador, venta, motivo } = pedido;
    const { documentosDeCartera, liberador, certificaciones } = this.dependencias;
    const certificacion = (await certificaciones.buscar(venta.certificacionId!))!;
    await liberador.bloquearCobros(certificacion.documentoDeLibroId!);
    const cargo = venta.cargoId ? await documentosDeCartera.buscarPorId(venta.cargoId, true) : null;
    if (cargo) await liberador.liberar(operador, { cargo, motivo });
    await this.facturas.anular(pedido);
  }

  private async rechazar({ id, motivo }: TramiteFel, rechazo: string | null): Promise<void> {
    const { tramites, auditoria } = this.dependencias;
    await tramites.anotar(id, { estado: 'rechazado', porQueFalta: rechazo });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_TRAMITES, registroId: id, accion: 'corregir', motivo },
      anterior: { estado: 'en_tramite', rechazo },
    });
  }
}

const autorizadaEn = ({ datos }: TramiteFel): Autorizada => ({
  autorizadorId: datos.autorizadorId,
  aceptacionId: datos.aceptacionId,
});
