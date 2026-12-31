import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { DevolucionSeHaceAnulando, DevolucionYaPedida } from '../../../dominio/camino-de-devolucion.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import { OtraNotaEnTramite } from '../../../dominio/nota-rechazada-por-la-sat.js';
import { AnulacionYaPedida } from '../../../dominio/tramite-fel.js';
import { caminoDeLaVenta, ventaConCertificador } from '../../apoyo/devoluciones-de-venta/certificada/camino.js';
import { cerrarLasNotasRechazadas } from '../../apoyo/devoluciones-de-venta/certificada/cerrar-las-notas-rechazadas.js';
import { CompletarLaDevolucion } from '../../apoyo/devoluciones-de-venta/certificada/completar-la-devolucion.js';
import type { DependenciasDeDevolverConCertificador } from '../../apoyo/devoluciones-de-venta/certificada/dependencias.js';
import {
  DevolverSinNota,
  type PedidoSinNota,
} from '../../apoyo/devoluciones-de-venta/certificada/devolver-sin-nota.js';
import { PedirLaNota } from '../../apoyo/devoluciones-de-venta/certificada/pedir-la-nota.js';
import { hayReemplazoEnTramite } from '../../apoyo/notas-rechazadas/en-tramite.js';
import { hashDelContenidoDeLaDevolucion } from '../../apoyo/devoluciones-de-venta/huella.js';
import type {
  DevolucionCertificadaDto,
  DevolucionDeVentaDto,
  SolicitudDeDevolucionDeVenta,
} from '../../dto/devolucion-de-venta.dto.js';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../puertos/puertos-de-tramites-fel.js';

const registrada = (devolucion: DevolucionDeVentaDto): DevolucionCertificadaDto => ({
  estado: devolucion.porRegularizar ? 'por_regularizar' : 'registrada',
  devolucion,
  avisos: devolucion.avisos ?? [],
});

const PEDIDA: DevolucionCertificadaDto = { estado: 'pedida', devolucion: null, avisos: [] };

/** La misma clave con otro contenido es un error. */
function exigirElMismoContenido(solicitud: SolicitudDeDevolucionDeVenta, hash: string): void {
  if (hash !== hashDelContenidoDeLaDevolucion(solicitud)) throw new ClaveDeIdempotenciaReutilizada();
}

/**
 * Devolver de una venta que facturó el certificador (§8.5): con nota de crédito que pide el sistema; si es a consumidor
 * final y está en plazo, anulando; si ya venció, sin nota y por regularizar.
 */
export class DevolverConCertificador extends CasoDeUsoConFuncion<
  SolicitudDeDevolucionDeVenta,
  DevolucionCertificadaDto,
  AsignacionesDelUsuario
> {
  readonly requisito = bajandoElDinero(
    segunLaOperacion('Devolver no exige una función; con deuda o saldo a favor exige la cartera y toma el candado'),
  );

  private readonly pedir: PedirLaNota;
  private readonly completar: CompletarLaDevolucion;
  private readonly sinNota: DevolverSinNota;

  constructor(private readonly dependencias: DependenciasDeDevolverConCertificador) {
    super(dependencias.guardia);
    this.pedir = new PedirLaNota(dependencias);
    this.completar = new CompletarLaDevolucion(dependencias);
    this.sinNota = new DevolverSinNota(dependencias);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /**
   * @throws DevolucionSeHaceAnulando, DevolucionYaPedida, AnulacionYaPedida, los de una devolución y los de Factura
   * electrónica al pedir la nota.
   */
  protected async correr(
    operador: Operador,
    pedido: SolicitudDeDevolucionDeVenta,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<DevolucionCertificadaDto> {
    const solicitud = { ...pedido, motivo: exigirMotivo(pedido.motivo), nota: null };
    const certificada = await ventaConCertificador(this.dependencias, operador, solicitud.ventaId);
    if (!certificada) throw new RecursoNoEncontrado('La factura electrónica de la venta');
    const venta = await this.dependencias.devolucionesDeVenta.bloquearVenta(solicitud.ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const previa = await this.reintento(solicitud);
    if (previa) return previa;
    const tramite = await this.dependencias.tramites.vivoDeLaVenta<DatosDeLaDevolucion>(venta.id);
    if (tramite) return this.seguir(operador, solicitud, tramite);
    return this.encaminar({ operador, solicitud, venta, asignaciones }, certificada);
  }

  private async encaminar(
    pedido: PedidoSinNota,
    certificada: NonNullable<Awaited<ReturnType<typeof ventaConCertificador>>>,
  ): Promise<DevolucionCertificadaDto> {
    const { operador, solicitud, venta } = pedido;
    const camino = await caminoDeLaVenta(this.dependencias, { operador, venta, certificada });
    if (camino === 'anular_y_facturar') throw new DevolucionSeHaceAnulando();
    const { tramites, solicitudes, rechazadasPorLaSat } = this.dependencias;
    if (await hayReemplazoEnTramite(rechazadasPorLaSat, venta.id)) throw new OtraNotaEnTramite();
    await cerrarLasNotasRechazadas({ tramites, notas: solicitudes }, operador, venta.id);
    if (camino === 'extemporanea') return registrada(await this.sinNota.ejecutar(pedido));
    await this.pedir.ejecutar(operador, solicitud);
    return PEDIDA;
  }

  /** La venta ya tiene algo pedido al certificador: terminarlo, repetir la respuesta o esperar. */
  private async seguir(
    operador: Operador,
    solicitud: SolicitudDeDevolucionDeVenta,
    tramite: TramiteFel<DatosDeLaDevolucion>,
  ): Promise<DevolucionCertificadaDto> {
    if (tramite.clase !== 'devolver') throw new AnulacionYaPedida();
    if (tramite.estado === 'por_completar') {
      return registrada(await this.completar.ejecutar(operador, solicitud, tramite));
    }
    const pedida = tramite.datos.solicitud;
    if (pedida.claveDeIdempotencia !== solicitud.claveDeIdempotencia) throw new DevolucionYaPedida();
    exigirElMismoContenido(solicitud, hashDelContenidoDeLaDevolucion(pedida));
    return PEDIDA;
  }

  private async reintento(solicitud: SolicitudDeDevolucionDeVenta): Promise<DevolucionCertificadaDto | null> {
    const { devolucionesDeVenta } = this.dependencias;
    const previa = await devolucionesDeVenta.porClave(solicitud.claveDeIdempotencia);
    if (!previa) return null;
    exigirElMismoContenido(solicitud, previa.hashDelContenido);
    return registrada((await devolucionesDeVenta.buscar(previa.id))!);
  }
}
