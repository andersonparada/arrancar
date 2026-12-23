import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  AnulacionDeTurnoCerradoNoDisponible,
  AnulacionSoloDesdeElOrigen,
  VentaInvalida,
  VentaRegularizada,
  VentaYaAnulada,
} from '../../../dominio/errores-de-ventas.js';
import { VentaAnulada } from '../../../dominio/eventos-de-ventas.js';
import type { SolicitudDeAnulacion, VentaDto } from '../../dto/venta.dto.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { autorizarAnulacion } from '../../apoyo/autorizaciones/autorizar-anulacion.js';
import { ReversionDeCartera } from '../../apoyo/ventas/reversion-de-cartera.js';
import { ReversionDeDescarga, type PedidoDeReversion } from '../../apoyo/ventas/reversion-de-descarga.js';
import { RECURSO_DE_VENTAS, type DependenciasDeVentas } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

export const PERMISO_ANULAR_TURNO_CERRADO = 'cuentas-por-cobrar.ventas.anular-turno-cerrado';
const LARGO_MAXIMO_DEL_MOTIVO = 300;

/** Una venta que no se puede anular desde aquí, según su estado. */
function exigirAnulable(venta: VentaParaAnular): void {
  if (venta.estado === 'anulada') throw new VentaYaAnulada('La venta ya está anulada.');
  if (venta.clase === 'formal') {
    throw new AnulacionSoloDesdeElOrigen('Una venta formal se anula desde su documento, no desde aquí.');
  }
}

export class AnularVenta extends CasoDeUsoConFuncion<SolicitudDeAnulacion, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = segunLaOperacion(
    'Anular una venta no exige una función (se puede aunque la caja se apague después), pero escribe en la caja y toma el candado',
  );

  private readonly reversion: ReversionDeDescarga;
  private readonly cartera: ReversionDeCartera;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    super(dependencias.guardia);
    this.reversion = new ReversionDeDescarga(dependencias);
    this.cartera = new ReversionDeCartera(dependencias);
  }

  /**
   * Anula una venta de control: queda con su número y su motivo, sus pagos dejan de contar y se anulan su cargo y sus
   * recibos de la cartera. Nadie la
   * anula solo: una segunda persona la autoriza (§4.8), salvo en un negocio de una sola persona. La mercadería no se
   * revierte por omisión: se dice si volvió (§11.2).
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws VentaYaAnulada, AnulacionSoloDesdeElOrigen o VentaRegularizada según su estado.
   * @throws VentaConAbonos o RequiereCuentasPorCobrar según lo que dejó en la cartera.
   * @throws AccesoDenegado si es de un turno cerrado o de un día anterior y falta el permiso.
   * @throws AnulacionDeTurnoCerradoNoDisponible si es de un turno cerrado: la devolución llega con los movimientos de caja.
   * @throws VentaInvalida si el motivo falta o es demasiado largo.
   * @throws FaltaSaberSiVolvio, UsuarioSinBodegaDeLaCaja o RequiereInventarios según la mercadería.
   * @throws AutorizacionRequerida o AutorizacionInvalida si la autorización falta o no sirve.
   */
  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    // Antes de abrir la transacción: `PermisosDeUsuario` usa su propia conexión del grupo.
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  protected correr(
    operador: Operador,
    solicitud: SolicitudDeAnulacion,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    return this.anularVenta({ operador, solicitud, asignaciones });
  }

  private async anularVenta(datos: {
    operador: Operador;
    solicitud: SolicitudDeAnulacion;
    asignaciones: AsignacionesDelUsuario;
  }): Promise<VentaDto> {
    const { operador, solicitud, asignaciones } = datos;
    const { consultas, reloj } = this.dependencias;
    const motivo = this.motivoValido(solicitud.motivo);
    const venta = await this.ventaAnulable(solicitud.ventaId);
    const hoy = await reloj.hoy(operador);
    const delPasado = this.exigirPermisoDelMomento({ venta, hoy, asignaciones });
    const anterior = await consultas.obtener(venta.id);
    await this.autorizar({ operador, venta, solicitud, delPasado });
    const { avisos, mercaderia } = await this.revertir({ operador, venta, solicitud, motivo, hoy });
    await this.cartera.revertir({ operador, venta, motivo, hoy });
    await this.anular(
      { operador, venta, anterior: mercaderia ? { ...anterior, mercaderia } : anterior },
      { motivo, hoy, autorizacionId: solicitud.autorizacionId },
    );
    return { ...(await consultas.obtener(venta.id)), avisos };
  }

  private revertir({
    solicitud,
    ...pedido
  }: Omit<PedidoDeReversion, 'mercaderia'> & { solicitud: SolicitudDeAnulacion }) {
    return this.reversion.revertir({ ...pedido, mercaderia: solicitud.mercaderia ?? null });
  }

  private motivoValido(texto: string): string {
    const motivo = texto.trim();
    if (!motivo || motivo.length > LARGO_MAXIMO_DEL_MOTIVO) {
      throw new VentaInvalida(`Escriba el motivo de la anulación (hasta ${LARGO_MAXIMO_DEL_MOTIVO} caracteres).`);
    }
    return motivo;
  }

  private autorizar(datos: {
    operador: Operador;
    venta: VentaParaAnular;
    solicitud: SolicitudDeAnulacion;
    delPasado: boolean;
  }): Promise<void> {
    const { operador, venta, solicitud, delPasado } = datos;
    return autorizarAnulacion(this.dependencias, {
      ...{ operador, accion: 'anular_venta', referencia: venta.id },
      caja: { id: venta.cajaId, clase: venta.claseDeCaja },
      montoEnCentavos: aCentavos(venta.total),
      autorizacionId: solicitud.autorizacionId,
      permisoDelPasado: delPasado ? PERMISO_ANULAR_TURNO_CERRADO : null,
    });
  }

  private async ventaAnulable(ventaId: string): Promise<VentaParaAnular> {
    const venta = await this.dependencias.ventas.bloquearParaAnular(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    exigirAnulable(venta);
    if (await this.dependencias.ventas.estaRegularizada(venta.id)) {
      throw new VentaRegularizada('Anule primero la regularización de esta venta.');
    }
    return venta;
  }

  /** Un turno cerrado, o una venta directa de un día anterior, exige su permiso propio (§24.8-M). @returns si es del pasado. */
  private exigirPermisoDelMomento(datos: {
    venta: VentaParaAnular;
    hoy: string;
    asignaciones: AsignacionesDelUsuario;
  }): boolean {
    const { venta, hoy, asignaciones } = datos;
    const delPasado = venta.estadoDelTurno === 'cerrado' || (venta.claseDeCaja === 'directa' && venta.fecha < hoy);
    if (!delPasado) return false;
    if (!tienePermiso(asignaciones, PERMISO_ANULAR_TURNO_CERRADO)) {
      throw new AccesoDenegado('Anular una venta de un turno cerrado o de un día anterior exige un permiso especial.');
    }
    // La directa no tiene turno ni movimientos de caja que revertir (§24.8-M.2): se anula con el permiso.
    if (venta.claseDeCaja !== 'directa') throw new AnulacionDeTurnoCerradoNoDisponible();
    return true;
  }

  private async anular(
    { operador, venta, anterior }: { operador: Operador; venta: VentaParaAnular; anterior: object },
    { motivo, hoy, autorizacionId }: { motivo: string; hoy: string; autorizacionId: string },
  ): Promise<void> {
    const { ventas, auditoria, publicadorDeEventos, avisos } = this.dependencias;
    await avisos.avisarPorAnular(operador, venta.id);
    await ventas.anular(venta.id, { anuladoPor: operador.usuarioId, motivo, fechaDeAnulacion: hoy, autorizacionId });
    await auditoria.registrar({ recurso: RECURSO_DE_VENTAS, registroId: venta.id, accion: 'anular', motivo, anterior });
    await publicadorDeEventos.publicar([eventoDeAnulacion({ operador, venta, hoy })]);
  }
}

function eventoDeAnulacion({ operador, venta, hoy }: { operador: Operador; venta: VentaParaAnular; hoy: string }) {
  return new VentaAnulada({
    empresaId: operador.empresaId,
    fecha: hoy,
    ventaId: venta.id,
    fechaDeLaVenta: venta.fecha,
    clase: venta.clase,
    totalCentavos: aCentavos(venta.total),
  });
}
