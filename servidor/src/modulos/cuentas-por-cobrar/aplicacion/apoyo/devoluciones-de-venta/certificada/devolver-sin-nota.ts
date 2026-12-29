import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { DineroFueraDePlazoSinPermiso } from '../../../../dominio/camino-de-devolucion.js';
import type { DevolucionDeVentaDto, SolicitudDeDevolucionDeVenta } from '../../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../../puertos/puertos-de-devoluciones-de-venta.js';
import { tienePermiso } from '../../../tiene-permiso.js';
import { DineroDevuelto } from '../dinero-devuelto.js';
import { EjecucionDeLaDevolucion, type DevolucionAutorizada } from '../ejecucion-de-la-devolucion.js';
import { PreparadorDeLaDevolucion } from '../preparador.js';
import { autorizarDevolucion } from '../segunda-persona.js';
import { clienteDelSaldoDe } from './piezas-de-la-preparacion.js';
import { PERMISO_DE_DINERO_FUERA_DE_PLAZO, type DependenciasDeDevolverConCertificador } from './dependencias.js';
import { tramiteDeLaVenta } from './pedir-la-nota.js';

export interface PedidoSinNota {
  operador: Operador;
  solicitud: SolicitudDeDevolucionDeVenta;
  venta: VentaPorDevolver;
  asignaciones: AsignacionesDelUsuario;
}

/**
 * La factura ya no se puede anular ni rebajar (§8.5): vuelve la mercadería y se arregla el dinero, pero el libro y el IVA
 * no cambian. Queda anotada como anulación extemporánea por regularizar.
 */
export class DevolverSinNota {
  private readonly preparador: PreparadorDeLaDevolucion;
  private readonly ejecucion: EjecucionDeLaDevolucion;
  private readonly dinero: DineroDevuelto;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
    this.ejecucion = new EjecucionDeLaDevolucion(dependencias);
    this.dinero = new DineroDevuelto(dependencias);
  }

  /** @throws ClienteDelSaldoRequerido, DineroFueraDePlazoSinPermiso y los de una devolución. */
  async ejecutar(pedido: PedidoSinNota): Promise<DevolucionDeVentaDto> {
    const autorizada = await this.autorizar(pedido);
    const devolucion = await this.ejecucion.ejecutar(autorizada);
    await this.anotarElTramite(autorizada, devolucion.id);
    return devolucion;
  }

  private async autorizar(pedido: PedidoSinNota): Promise<DevolucionAutorizada> {
    const { operador, solicitud, venta, asignaciones } = pedido;
    const clienteDelSaldo = await clienteDelSaldoDe(this.dependencias, solicitud, venta);
    const opciones = { delCertificador: true, porRegularizar: true, clienteDelSaldo };
    const plan = await this.preparador.preparar(solicitud, operador, opciones);
    const conDinero = plan.reparto.entregadoCentavos > 0;
    if (conDinero && !tienePermiso(asignaciones, PERMISO_DE_DINERO_FUERA_DE_PLAZO)) {
      throw new DineroFueraDePlazoSinPermiso();
    }
    const hoy = await this.dependencias.reloj.hoy(operador);
    const revision = { operador, solicitud, plan, hoy, siempre: conDinero };
    const autorizadorId = await autorizarDevolucion(this.dependencias, revision);
    const aceptacionId = await this.dinero.exigirAceptacion({ ...revision, autorizadorId });
    return { operador, solicitud, plan, hoy, autorizadorId, aceptacionId };
  }

  private async anotarElTramite(autorizada: DevolucionAutorizada, devolucionId: string): Promise<void> {
    const { solicitud, plan, autorizadorId } = autorizada;
    await this.dependencias.tramites.crear({
      ...tramiteDeLaVenta(plan),
      clase: 'anulacion_extemporanea',
      estado: 'hecho',
      motivo: solicitud.motivo,
      datos: { solicitud, devolucionId },
      autorizacionId: autorizadorId ? (solicitud.autorizacionId ?? null) : null,
      solicitudId: null,
    });
  }
}
