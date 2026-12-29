import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeDevolucionDeVenta } from '../../../dto/devolucion-de-venta.dto.js';
import type { DatosDeLaDevolucion } from '../../../puertos/puertos-de-tramites-fel.js';
import { PreparadorDeLaDevolucion, type OpcionesDePreparacion, type PlanDeDevolucion } from '../preparador.js';
import { caminoDeLaVenta, ventaConCertificador } from './camino.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';
import { clienteDelSaldoDe, notaYaAnotada } from './piezas-de-la-preparacion.js';

/**
 * Lo que la segunda persona autoriza se calcula igual que al devolver: según la venta la haya facturado el certificador
 * o no, y por cuál camino le toque.
 */
export class PreparadorParaAutorizar {
  private readonly preparador: PreparadorDeLaDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
  }

  async preparar(solicitud: SolicitudDeDevolucionDeVenta, operador: Operador): Promise<PlanDeDevolucion> {
    return this.preparador.preparar(solicitud, operador, await this.opcionesDe(solicitud, operador));
  }

  private async opcionesDe(
    solicitud: SolicitudDeDevolucionDeVenta,
    operador: Operador,
  ): Promise<OpcionesDePreparacion> {
    const certificada = await ventaConCertificador(this.dependencias, operador, solicitud.ventaId);
    const venta = certificada && (await this.dependencias.devolucionesDeVenta.leerVenta(solicitud.ventaId));
    if (!certificada || !venta) return {};
    const tramite = await this.dependencias.tramites.vivoDeLaVenta<DatosDeLaDevolucion>(venta.id);
    if (tramite?.estado === 'por_completar' && tramite.clase === 'devolver') {
      return { delCertificador: true, notaRegistrada: await notaYaAnotada(this.dependencias, tramite) };
    }
    const camino = await caminoDeLaVenta(this.dependencias, { operador, venta, certificada });
    if (camino !== 'extemporanea') return { delCertificador: true };
    const clienteDelSaldo = await clienteDelSaldoDe(this.dependencias, solicitud, venta);
    return { delCertificador: true, porRegularizar: true, clienteDelSaldo };
  }
}
