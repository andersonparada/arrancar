import type { DatosDeLaDevolucion } from '../../../puertos/puertos-de-tramites-fel.js';
import { ensayarEnElLibro } from '../../ensayo-en-el-libro.js';
import { DineroDevuelto } from '../dinero-devuelto.js';
import type { DevolucionAutorizada } from '../ejecucion-de-la-devolucion.js';
import { PreparadorDeLaDevolucion, type PlanDeDevolucion } from '../preparador.js';
import { autorizarDevolucion } from '../segunda-persona.js';
import type { SolicitudDeDevolucionDeVenta } from '../../../dto/devolucion-de-venta.dto.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';
import { armarLaNota, type NotaArmada } from './documento-de-la-nota.js';
import { huellaDelPlan } from './huella-del-plan.js';
import { revisarLaFichaDelSaldo } from './identificacion-del-saldo.js';

interface NotaPedida {
  tramiteId: string;
  solicitudId: string;
  tipoDte: DatosDeLaDevolucion['tipoDte'];
  lineasDelLibro: DatosDeLaDevolucion['lineasDeLaNota'];
}

/** Autoriza la devolución y pide la nota: nada se mueve hasta que el certificador la confirme. */
export class PedirLaNota {
  private readonly preparador: PreparadorDeLaDevolucion;
  private readonly dinero: DineroDevuelto;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
    this.dinero = new DineroDevuelto(dependencias);
  }

  async ejecutar(operador: Operador, solicitud: SolicitudDeDevolucionDeVenta): Promise<void> {
    const autorizada = await this.autorizar(operador, solicitud);
    const { plan, hoy } = autorizada;
    const tramiteId = crypto.randomUUID();
    const nota = { operador, plan, tramiteId, motivo: solicitud.motivo, hoy };
    const armada = await armarLaNota(this.dependencias, nota);
    await this.exigirQueSePuedaAnotar(operador, { plan, hoy, armada });
    const { pedido, lineasDelLibro } = armada;
    const { solicitudId } = await this.dependencias.solicitudes.pedir(operador, pedido);
    const tipoDte = pedido.documento.tipoDte as DatosDeLaDevolucion['tipoDte'];
    await this.anotarElTramite(autorizada, { tramiteId, solicitudId, tipoDte, lineasDelLibro });
  }

  /**
   * La nota certificada no se deshace: antes de pedirla se revisa que el libro la admita, con el tope de IVA que una
   * rebaja anterior pudo gastar. Que no pase de lo que queda de la factura ya lo exige el dinero devuelto.
   * @throws las del Libro de ventas.
   */
  private async exigirQueSePuedaAnotar(
    operador: Operador,
    { plan, hoy, armada }: { plan: PlanDeDevolucion; hoy: string; armada: NotaArmada },
  ): Promise<void> {
    const { unidadDeTrabajo, notas } = this.dependencias;
    const { pedido, lineasDelLibro, facturaEnElLibroId } = armada;
    const { tipoDte, receptor } = pedido.documento;
    await ensayarEnElLibro(unidadDeTrabajo, (numeracion) =>
      notas.registrarNota(operador, {
        ...{ tipoDte: tipoDte as DatosDeLaDevolucion['tipoDte'], ...numeracion, fechaEmision: hoy },
        clienteId: plan.venta.clienteId!,
        receptor: { tipoDeIdentificacion: receptor.clase, nit: receptor.identificacion, nombre: receptor.nombre },
        documentoDeLaFacturaId: facturaEnElLibroId,
        ivaDelDteCentavos: null,
        lineas: lineasDelLibro,
      }),
    );
  }

  private async autorizar(operador: Operador, solicitud: SolicitudDeDevolucionDeVenta): Promise<DevolucionAutorizada> {
    const plan = await this.preparador.preparar(solicitud, operador, { delCertificador: true });
    // Antes de pedirla: una nota certificada ya no se puede deshacer.
    if (plan.reparto.aFavorCentavos > 0) {
      await revisarLaFichaDelSaldo(this.dependencias, operador, plan.venta.clienteId!);
    }
    const hoy = await this.dependencias.reloj.hoy(operador);
    const revision = { operador, solicitud, plan, hoy };
    const autorizadorId = await autorizarDevolucion(this.dependencias, revision);
    await this.dinero.exigirEfectivo(revision);
    const aceptacionId = await this.dinero.exigirAceptacion({ ...revision, autorizadorId });
    return { ...revision, autorizadorId, aceptacionId };
  }

  private anotarElTramite(autorizada: DevolucionAutorizada, nota: NotaPedida): Promise<string> {
    const { solicitud, plan, autorizadorId, aceptacionId } = autorizada;
    return this.dependencias.tramites.crear({
      id: nota.tramiteId,
      ...tramiteDeLaVenta(plan),
      clase: 'devolver',
      motivo: solicitud.motivo,
      datos: {
        ...{ solicitud, autorizadorId, aceptacionId, huella: huellaDelPlan(plan) },
        ...{ tipoDte: nota.tipoDte, lineasDeLaNota: nota.lineasDelLibro },
      },
      autorizacionId: autorizadorId ? (solicitud.autorizacionId ?? null) : null,
      solicitudId: nota.solicitudId,
    });
  }
}

export const tramiteDeLaVenta = ({ venta }: PlanDeDevolucion) => ({
  ventaId: venta.id,
  cajaId: venta.cajaId,
  claseDeCaja: venta.claseDeCaja,
});
