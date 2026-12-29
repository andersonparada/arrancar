import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esDelPasado } from '../../../dominio/anulacion-de-venta.js';
import {
  destinoParaGuardar,
  reclasificacionDe,
  type DestinoDeLaMercaderia,
} from '../../../dominio/descarga-de-venta.js';
import { VentaRegularizada } from '../../../dominio/errores-de-ventas.js';
import { exigirSinDevoluciones } from '../../../dominio/venta-por-devolver.js';
import {
  anulacionDeLaFactura,
  exigirAnulable,
  motivoDeAnulacionDeVenta,
  type AnulacionDeFactura,
} from '../../../dominio/anulacion-de-venta-con-factura.js';
import type { SolicitudDeAnulacion, VentaDto } from '../../dto/venta.dto.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { autorizarAnulacion } from '../../apoyo/autorizaciones/autorizar-anulacion.js';
import { eventoDeVentaAnulada } from '../../apoyo/ventas/evento-de-anulacion.js';
import { DevolucionDeLaVenta, type DineroDeLaVenta } from '../../apoyo/ventas/dinero-de-la-venta.js';
import { ReversionDeCartera, type RecibosDeLaVenta } from '../../apoyo/ventas/reversion-de-cartera.js';
import {
  anotarRegresos,
  rastroDeLaDevolucion,
  revisarSinCaja,
  type AnulacionSinCaja,
} from '../../apoyo/ventas/anulacion-sin-caja.js';
import {
  ReversionDeDescarga,
  tieneMercaderia,
  type PedidoDeReversion,
  type ResultadoDeReversion,
} from '../../apoyo/ventas/reversion-de-descarga.js';
import { conSuFactura } from '../../apoyo/ventas/con-su-factura.js';
import { soltarLaSolicitud } from '../../apoyo/ventas/certificador/soltar-la-solicitud.js';
import { AnulacionDeLaFacturaDeVenta } from '../../apoyo/ventas/con-factura/anulacion-de-la-factura.js';
import { RECURSO_DE_VENTAS, type DependenciasDeAnularVenta } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export const PERMISO_ANULAR_TURNO_CERRADO = 'cuentas-por-cobrar.ventas.anular-turno-cerrado';

interface Anulacion {
  operador: Operador;
  solicitud: SolicitudDeAnulacion;
  venta: VentaParaAnular;
  recibos: RecibosDeLaVenta;
  dinero: DineroDeLaVenta;
  motivo: string;
  hoy: string;
  /** Lo que se hace con su factura; nulo en una venta de control. */
  factura: AnulacionDeFactura | null;
}

export class AnularVenta extends CasoDeUsoConFuncion<SolicitudDeAnulacion, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = bajandoElDinero(
    segunLaOperacion(
      'Anular una venta no exige una función (se puede aunque la caja se apague después), pero escribe en la caja y toma el candado',
    ),
  );

  private readonly reversion: ReversionDeDescarga;
  private readonly cartera: ReversionDeCartera;
  private readonly devolucion: DevolucionDeLaVenta;
  private readonly facturas: AnulacionDeLaFacturaDeVenta;

  constructor(private readonly dependencias: DependenciasDeAnularVenta) {
    super(dependencias.guardia);
    this.reversion = new ReversionDeDescarga(dependencias);
    this.cartera = new ReversionDeCartera(dependencias);
    this.devolucion = new DevolucionDeLaVenta(dependencias);
    this.facturas = new AnulacionDeLaFacturaDeVenta(dependencias);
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
   * @throws RecursoNoEncontrado, VentaYaAnulada, AnulacionSoloDesdeElOrigen o VentaRegularizada.
   * @throws SolicitudEnCurso o CancelacionSinLaMercaderia en una venta sin certificar.
   * @throws VentaConAbonos, RequiereCuentasPorCobrar, CobroConDevoluciones o CobroDepositado.
   * @throws AccesoDenegado si toca algo del pasado y falta el permiso.
   * @throws TurnoDeDevolucionRequerido, EfectivoInsuficienteParaDevolver o DatosDeDevolucionIncompletos.
   * @throws VentaInvalida, FaltaSaberSiVolvio, UsuarioSinBodegaDeLaCaja o RequiereInventarios.
   * @throws AutorizacionRequerida o AutorizacionInvalida si una autorización falta o no sirve.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeAnulacion,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    const anulacion = await this.preparar(operador, solicitud);
    const delPasado = this.exigirPermisoDelMomento(anulacion, asignaciones);
    const anterior = await this.dependencias.consultas.obtener(anulacion.venta.id);
    const sinCaja = await revisarSinCaja(this.dependencias, operador, anulacion);
    const autorizadorId = await this.autorizar(anulacion, delPasado, sinCaja);
    const aceptacionId = await this.devolucion.exigir({ ...anulacion, autorizadorId });
    const { avisos, destino, mercaderia } = await this.revertir(anulacion, autorizadorId);
    await this.cartera.revertir({ ...anulacion, regresos: sinCaja?.regresos }, anulacion.recibos);
    await anotarRegresos(this.dependencias.anulacionDirecta, sinCaja);
    const rastro = rastroDeLaDevolucion(sinCaja, { operador, autorizadorId });
    await this.anular(anulacion, {
      destino,
      sinCaja,
      anterior: { ...anterior, ...rastro, ...(mercaderia && { mercaderia }), ...anulacion.factura },
    });
    avisos.push(...(await this.facturas.anular(anulacion)));
    await this.devolucion.sacar({ ...anulacion, autorizadorId }, { ...anulacion, aceptacionId });
    await this.publicar({ ...anulacion, sinCaja });
    return this.responder(anulacion, avisos);
  }

  private async responder({ operador, venta }: Anulacion, avisos: string[]): Promise<VentaDto> {
    const { consultas, facturaElectronica } = this.dependencias;
    const anulada = await conSuFactura(facturaElectronica, operador, await consultas.obtener(venta.id));
    return { ...anulada, avisos };
  }

  /** Los candados en el orden del módulo (venta, recibos, cargos, turno) antes de mirar nada. */
  private async preparar(operador: Operador, solicitud: SolicitudDeAnulacion): Promise<Anulacion> {
    const motivo = motivoDeAnulacionDeVenta(solicitud);
    const venta = await this.ventaAnulable(solicitud.ventaId);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const factura = anulacionDeLaFactura(venta, solicitud, hoy);
    await soltarLaSolicitud(this.dependencias, { operador, venta, solicitud });
    const recibos = await this.cartera.bloquear(venta);
    const dinero = await this.devolucion.preparar(venta);
    return { operador, solicitud, venta, recibos, dinero, motivo, hoy, factura };
  }

  private revertir(
    { operador, solicitud, venta, motivo, hoy }: Anulacion,
    autorizadaPor: string,
  ): Promise<ResultadoDeReversion> {
    const mercaderia = solicitud.mercaderia ?? null;
    const pedido: PedidoDeReversion = { operador, venta, motivo, hoy, mercaderia, autorizadaPor };
    return this.reversion.revertir(pedido);
  }

  private autorizar(
    { operador, venta, solicitud }: Anulacion,
    delPasado: boolean,
    sinCaja: AnulacionSinCaja | null,
  ): Promise<string> {
    return autorizarAnulacion(this.dependencias, {
      ...{ operador, accion: sinCaja?.accion ?? 'anular_venta', referencia: venta.id },
      ...(sinCaja && { huella: sinCaja.hash, vetables: sinCaja.vetables }),
      caja: { id: venta.cajaId, clase: venta.claseDeCaja },
      montoEnCentavos: aCentavos(venta.total),
      autorizacionId: solicitud.autorizacionId,
      permisoDelPasado: delPasado ? PERMISO_ANULAR_TURNO_CERRADO : null,
      reclasificacion: tieneMercaderia(venta) ? reclasificacionDe(solicitud.mercaderia ?? null) : null,
      causa: solicitud.causa ?? null,
    });
  }

  private async ventaAnulable(ventaId: string): Promise<VentaParaAnular> {
    const venta = await this.dependencias.ventas.bloquearParaAnular(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    exigirAnulable(venta);
    if (await this.dependencias.ventas.estaRegularizada(venta.id)) {
      throw new VentaRegularizada('Anule primero la regularización de esta venta.');
    }
    exigirSinDevoluciones(await this.dependencias.devolucionesDeVenta.vigentesDeLaVenta(venta.id));
    return venta;
  }

  /** Lo de un turno cerrado o de un día anterior exige su permiso propio (§24.8-M). @returns si es del pasado. */
  private exigirPermisoDelMomento({ venta, dinero, hoy }: Anulacion, asignaciones: AsignacionesDelUsuario): boolean {
    if (!esDelPasado(venta, dinero.pagos, hoy)) return false;
    if (!tienePermiso(asignaciones, PERMISO_ANULAR_TURNO_CERRADO)) {
      throw new AccesoDenegado('Anular una venta de un turno cerrado o de un día anterior exige un permiso especial.');
    }
    return true;
  }

  private async anular(
    anulacion: Anulacion,
    {
      anterior,
      destino,
      sinCaja,
    }: { anterior: object; destino: DestinoDeLaMercaderia | null; sinCaja: AnulacionSinCaja | null },
  ): Promise<void> {
    const { operador, venta, solicitud, motivo, hoy } = anulacion;
    const { ventas, auditoria, avisos } = this.dependencias;
    await avisos.avisarPorAnular(operador, venta.id);
    await ventas.anular(venta.id, {
      ...{ anuladoPor: operador.usuarioId, motivo, fechaDeAnulacion: hoy },
      autorizacionId: solicitud.autorizacionId,
      ...destinoParaGuardar(destino),
      devolucionDirecta: sinCaja?.devolucion ?? null,
    });
    await auditoria.registrar({ recurso: RECURSO_DE_VENTAS, registroId: venta.id, accion: 'anular', motivo, anterior });
  }

  private async publicar(anulacion: Anulacion & { sinCaja: AnulacionSinCaja | null }): Promise<void> {
    const { paraVender, publicadorDeEventos } = this.dependencias;
    await publicadorDeEventos.publicar([await eventoDeVentaAnulada(paraVender, anulacion)]);
  }
}
