import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { LineasDistintasDeLaNota, SaldoDeLaNotaUsado } from '../../../../dominio/camino-de-devolucion.js';
import type { DevolucionDeVentaDto, SolicitudDeDevolucionDeVenta } from '../../../dto/devolucion-de-venta.dto.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import { DineroDevuelto } from '../dinero-devuelto.js';
import { EjecucionDeLaDevolucion, type DevolucionAutorizada } from '../ejecucion-de-la-devolucion.js';
import { lineasDevueltas } from '../huella.js';
import { PreparadorDeLaDevolucion } from '../preparador.js';
import { autorizarDevolucion } from '../segunda-persona.js';
import { notaYaAnotada, type NotaYaAnotada } from './piezas-de-la-preparacion.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';

type Tramite = TramiteFel<DatosDeLaDevolucion>;

/** La nota ya salió y falta el dinero o la mercadería: se devuelve exactamente lo de la nota, autorizado otra vez. */
export class CompletarLaDevolucion {
  private readonly preparador: PreparadorDeLaDevolucion;
  private readonly ejecucion: EjecucionDeLaDevolucion;
  private readonly dinero: DineroDevuelto;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    this.preparador = new PreparadorDeLaDevolucion(dependencias);
    this.ejecucion = new EjecucionDeLaDevolucion(dependencias);
    this.dinero = new DineroDevuelto(dependencias);
  }

  /** @throws LineasDistintasDeLaNota, SaldoDeLaNotaUsado y los de una devolución. */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeDevolucionDeVenta,
    tramite: Tramite,
  ): Promise<DevolucionDeVentaDto> {
    if (lineasDevueltas(solicitud) !== lineasDevueltas(tramite.datos.solicitud)) throw new LineasDistintasDeLaNota();
    const nota = await notaYaAnotada(this.dependencias, tramite);
    const autorizada = await this.autorizar(operador, solicitud, nota);
    // Primero deja de estar en curso: si no, la venta no admite la devolución.
    await this.dependencias.tramites.anotar(tramite.id, { estado: 'hecho', porQueFalta: null });
    const { certificacionId } = tramite;
    const devolucion = await this.ejecucion.ejecutar(autorizada, () =>
      Promise.resolve({ certificacionId: certificacionId!, abonoId: nota.abonoId, avisos: [] }),
    );
    const ahora = this.dependencias.ahora();
    await this.dependencias.tramites.anotar(tramite.id, { dineroHechoEn: ahora, mercaderiaHechaEn: ahora });
    return devolucion;
  }

  private async autorizar(
    operador: Operador,
    solicitud: SolicitudDeDevolucionDeVenta,
    nota: NotaYaAnotada,
  ): Promise<DevolucionAutorizada> {
    const opciones = { delCertificador: true, notaRegistrada: nota };
    const plan = await this.preparador.preparar(solicitud, operador, opciones);
    await this.exigirSaldoDeLaNota(nota.abonoId, plan.reparto);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const revision = { operador, solicitud, plan, hoy, siempre: true };
    const autorizadorId = await autorizarDevolucion(this.dependencias, revision);
    const aceptacionId = await this.dinero.exigirAceptacion({ ...revision, autorizadorId });
    return { operador, solicitud, plan, hoy, autorizadorId, aceptacionId };
  }

  private async exigirSaldoDeLaNota(
    abonoId: string,
    { entregadoCentavos, aFavorCentavos }: { entregadoCentavos: number; aFavorCentavos: number },
  ): Promise<void> {
    const abono = await this.dependencias.consultasDeDocumentos.buscar(abonoId);
    const libre = abono?.saldoCentavos ?? 0;
    if (libre < entregadoCentavos + aFavorCentavos) throw new SaldoDeLaNotaUsado();
  }
}
