import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../../core/compartido/dominio/errores.js';
import type {
  DteCertificado,
  SolicitudResuelta,
} from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { CambioLoAutorizado } from '../../../../dominio/tramite-fel.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import { RECURSO_DE_TRAMITES } from '../../ventas/tramites/dependencias-de-tramites.js';
import { EjecucionDeLaDevolucion } from '../ejecucion-de-la-devolucion.js';
import { PreparadorDeLaDevolucion } from '../preparador.js';
import { anotarLaNotaCertificada, type NotaCertificada } from './anotar-la-nota-certificada.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';
import { huellaDelPlan } from './huella-del-plan.js';

type Tramite = TramiteFel<DatosDeLaDevolucion>;

/**
 * Lo que contestó el certificador (§8.5). Con la nota, se ejecuta exactamente lo autorizado; si el turno, el efectivo o
 * la mercadería ya no lo permiten, la nota igual queda anotada y la devolución, por completar. Rechazada, nada cambia.
 */
export class ResolverLaNota {
  private readonly preparador: PreparadorDeLaDevolucion;
  private readonly ejecucion: EjecucionDeLaDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
    this.ejecucion = new EjecucionDeLaDevolucion(dependencias);
  }

  async ejecutar(operador: Operador, aviso: SolicitudResuelta, tramite: Tramite): Promise<void> {
    if (aviso.resultado === 'rechazada') return this.rechazar(tramite, aviso.motivoDeRechazo);
    const { tramites, ahora } = this.dependencias;
    const fiscalHechoEn = ahora();
    // Antes de mover nada: mientras el trámite está en curso, la venta no admite devoluciones ni aplicaciones.
    await tramites.anotar(tramite.id, { estado: 'hecho', fiscalHechoEn });
    const nota = await this.notaDe(operador, aviso, tramite);
    const porQueFalta = await this.devolverLoAutorizado(nota, tramite);
    if (porQueFalta === null) {
      return tramites.anotar(tramite.id, { dineroHechoEn: fiscalHechoEn, mercaderiaHechaEn: fiscalHechoEn });
    }
    const { certificacionId } = await anotarLaNotaCertificada(this.dependencias, nota);
    await tramites.anotar(tramite.id, { estado: 'por_completar', porQueFalta, certificacionId });
  }

  private async notaDe(
    operador: Operador,
    aviso: SolicitudResuelta,
    { ventaId, datos }: Tramite,
  ): Promise<NotaCertificada> {
    const { devolucionesDeVenta, certificaciones, porCertificar } = this.dependencias;
    const venta = (await devolucionesDeVenta.leerVenta(ventaId))!;
    const factura = (await certificaciones.buscar(venta.certificacionId!))!;
    const certificado = aviso as SolicitudResuelta & { dte: DteCertificado };
    const { receptor } = await porCertificar.leer(ventaId);
    return { operador, aviso: certificado, datos, clienteId: venta.clienteId!, receptor, factura };
  }

  /** @returns `null` si se hizo todo; si no se pudo, por qué, sin haber cambiado nada. */
  private async devolverLoAutorizado(nota: NotaCertificada, tramite: Tramite): Promise<string | null> {
    try {
      await this.dependencias.unidadDeTrabajo.aislar(() => this.devolver(nota, tramite));
      return null;
    } catch (error) {
      if (!(error instanceof ErrorEsperado)) throw error;
      return error.message;
    }
  }

  private async devolver(nota: NotaCertificada, { id, datos, motivo }: Tramite): Promise<void> {
    const { operador } = nota;
    const solicitud = { ...datos.solicitud, motivo };
    const plan = await this.preparador.preparar(solicitud, operador, { delCertificador: true });
    if (huellaDelPlan(plan) !== datos.huella) throw new CambioLoAutorizado();
    const hoy = await this.dependencias.reloj.hoy(operador);
    const { autorizadorId, aceptacionId } = datos;
    const autorizada = { operador, solicitud, plan, hoy, autorizadorId, aceptacionId };
    let certificacionId = '';
    await this.ejecucion.ejecutar(autorizada, async () => {
      const anotada = await anotarLaNotaCertificada(this.dependencias, nota);
      certificacionId = anotada.certificacionId;
      return anotada;
    });
    await this.dependencias.tramites.anotar(id, { certificacionId });
  }

  private async rechazar({ id, motivo }: Tramite, rechazo: string | null): Promise<void> {
    const { tramites, auditoria } = this.dependencias;
    await tramites.anotar(id, { estado: 'rechazado', porQueFalta: rechazo });
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_TRAMITES, registroId: id, accion: 'corregir', motivo },
      anterior: { estado: 'en_tramite', rechazo },
    });
  }
}
