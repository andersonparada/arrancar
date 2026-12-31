import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  anulacionDeLaFactura,
  esCertificadaPorElCertificador,
  estaSinCertificar,
  exigirAnulable,
  motivoDeAnulacionDeVenta,
} from '../../../dominio/anulacion-de-venta-con-factura.js';
import type { SolicitudDeAnulacion, VentaDto } from '../../dto/venta.dto.js';
import {
  bloquearVentaPorAnular,
  EjecucionDeLaAnulacion,
  exigirPermisoDelMomento,
  type Anulacion,
} from '../../apoyo/ventas/anulacion/ejecucion-de-la-anulacion.js';
import { AnulacionDeLaRechazada } from '../../apoyo/ventas/rechazada/anulacion-de-la-rechazada.js';
import type { DependenciasDeRechazada } from '../../apoyo/ventas/rechazada/rechazada-por-resolver.js';
import { exigirSinRebajaRechazadaPendiente } from '../../apoyo/notas-rechazadas/exigir-resuelta.js';
import type { NotasRechazadas } from '../../puertos/puertos-de-notas-rechazadas.js';
import { conSuFactura } from '../../apoyo/ventas/con-su-factura.js';
import { avisarSiEsDelPasado } from '../../apoyo/ventas/tramites/avisar-si-es-del-pasado.js';
import { soltarLaSolicitud } from '../../apoyo/ventas/certificador/soltar-la-solicitud.js';
import type { DependenciasDeTramites } from '../../apoyo/ventas/tramites/dependencias-de-tramites.js';
import { TramiteDeAnulacion } from '../../apoyo/ventas/tramites/tramite-de-anulacion.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export class AnularVenta extends CasoDeUsoConFuncion<SolicitudDeAnulacion, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = bajandoElDinero(
    segunLaOperacion(
      'Anular una venta no exige una función (se puede aunque la caja se apague después), pero escribe en la caja y toma el candado',
    ),
  );

  private readonly ejecucion: EjecucionDeLaAnulacion;
  private readonly tramite: TramiteDeAnulacion;
  private readonly rechazada: AnulacionDeLaRechazada;

  constructor(
    private readonly dependencias: DependenciasDeTramites & {
      rechazadas: DependenciasDeRechazada;
      notasRechazadas: NotasRechazadas;
    },
  ) {
    super(dependencias.guardia);
    this.ejecucion = new EjecucionDeLaAnulacion(dependencias);
    this.tramite = new TramiteDeAnulacion(dependencias);
    this.rechazada = new AnulacionDeLaRechazada(dependencias, this.ejecucion);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    // Antes de abrir la transacción: `PermisosDeUsuario` usa su propia conexión del grupo.
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /**
   * Anula una venta de control, una con factura transcrita (con su factura en el Libro de ventas) o una sin certificar
   * (su solicitud se cancela si no ha salido): queda con su número y su motivo, y se anulan su cargo y sus recibos. Los
   * pagos de un turno abierto dejan de contar; los de un turno cerrado se devuelven desde el turno de hoy. Nadie la anula
   * solo: una segunda persona la autoriza (§4.8), salvo en un negocio de una sola persona. La mercadería no se revierte
   * por omisión: se dice si volvió (§11.2).
   * La que certificó el certificador no se anula aquí mismo: se pide su anulación y se ejecuta cuando la SAT confirma.
   * @throws RecursoNoEncontrado, VentaYaAnulada, AnulacionSoloDesdeElOrigen o VentaRegularizada.
   * @throws SolicitudEnCurso o CancelacionSinLaMercaderia en una venta sin certificar.
   * @throws VentaConAbonos, RequiereCuentasPorCobrar, CobroConDevoluciones o CobroDepositado.
   * @throws AccesoDenegado si toca algo del pasado y falta el permiso.
   * @throws TurnoDeDevolucionRequerido, EfectivoInsuficienteParaDevolver o DatosDeDevolucionIncompletos.
   * @throws VentaInvalida, FaltaSaberSiVolvio, UsuarioSinBodegaDeLaCaja o RequiereInventarios.
   * @throws AutorizacionRequerida o AutorizacionInvalida si una autorización falta o no sirve.
   * @throws AnulacionYaPedida, PlazoDeAnulacionVencido o ErrorDeCapturaConCertificador con una factura del certificador.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeAnulacion,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    const vista = await this.dependencias.ventas.bloquearParaAnular(solicitud.ventaId);
    if (vista) await exigirSinRebajaRechazadaPendiente(this.dependencias.notasRechazadas, vista.id);
    if (vista && esCertificadaPorElCertificador(vista)) {
      if (await this.dependencias.ventas.estaRechazadaPorLaSat(vista.id)) {
        return this.responder(operador, vista.id, await this.rechazada.anular(operador, solicitud, asignaciones));
      }
      return this.responder(operador, vista.id, await this.tramite.pedir(operador, solicitud, asignaciones));
    }
    const anulacion = await this.preparar(operador, solicitud);
    const delPasado = exigirPermisoDelMomento(anulacion, asignaciones);
    const revision = await this.ejecucion.revisar(anulacion);
    const autorizada = await this.ejecucion.autorizar(anulacion, { delPasado, sinCaja: revision.sinCaja });
    const avisos = await this.ejecucion.ejecutar(anulacion, revision, autorizada);
    // La que todavía no tenía factura del certificador: también es dinero que se deshace después.
    if (estaSinCertificar(anulacion.venta)) await avisarSiEsDelPasado(this.dependencias, anulacion);
    return this.responder(operador, anulacion.venta.id, avisos);
  }

  private async responder(operador: Operador, ventaId: string, avisos: string[]): Promise<VentaDto> {
    const { consultas, facturaElectronica } = this.dependencias;
    const venta = await conSuFactura(facturaElectronica, operador, await consultas.obtener(ventaId));
    return { ...venta, avisos };
  }

  private async preparar(operador: Operador, solicitud: SolicitudDeAnulacion): Promise<Anulacion> {
    const motivo = motivoDeAnulacionDeVenta(solicitud);
    const venta = await bloquearVentaPorAnular(this.dependencias, solicitud.ventaId, { revisar: exigirAnulable });
    const hoy = await this.dependencias.reloj.hoy(operador);
    const factura = anulacionDeLaFactura(venta, solicitud, hoy);
    await soltarLaSolicitud(this.dependencias, { operador, venta, solicitud });
    return this.ejecucion.preparar({ operador, solicitud, venta, motivo, hoy, factura });
  }
}
