import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { destinoParaGuardar, reclasificacionDe } from '../../../dominio/descarga-de-venta.js';
import { reglaDeLaSolicitud } from '../../../dominio/acciones-autorizables.js';
import { Autorizantes } from '../../apoyo/autorizaciones/autorizantes.js';
import { AutorizadorSinPermiso } from '../../../dominio/errores-de-autorizaciones.js';
import {
  AnulacionDeTurnoCerradoNoDisponible,
  AnulacionSoloDesdeElOrigen,
  VentaConCargo,
  VentaInvalida,
  VentaRegularizada,
  VentaYaAnulada,
} from '../../../dominio/errores-de-ventas.js';
import { VentaAnulada } from '../../../dominio/eventos-de-ventas.js';
import type { SolicitudDeAnulacion, VentaDto } from '../../dto/venta.dto.js';
import type { DatosDeAnulacion, VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import {
  ReversionDeDescarga,
  tieneMercaderia,
  type PedidoDeReversion,
} from '../../apoyo/ventas/reversion-de-descarga.js';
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
  if (venta.cargoId !== null || venta.condicion !== 'contado') {
    throw new VentaConCargo('Una venta a crédito se anula desde la cartera.');
  }
}

interface MomentoDeAnulacion {
  motivo: string;
  hoy: string;
}

export class AnularVenta extends CasoDeUsoConFuncion<SolicitudDeAnulacion, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = segunLaOperacion(
    'Anular una venta no exige una función (se puede aunque la caja se apague después), pero escribe en la caja y toma el candado',
  );

  private readonly autorizaciones: AutorizacionesDeVenta;
  private readonly reversion: ReversionDeDescarga;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    super(dependencias.guardia);
    this.autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.reversion = new ReversionDeDescarga(dependencias);
  }

  /**
   * Anula una venta de contado de control: queda con su número y su motivo, y sus pagos dejan de contar. Nadie la
   * anula solo: una segunda persona la autoriza (§4.8), salvo en un negocio de una sola persona. La mercadería no se
   * revierte por omisión: se dice si volvió (§11.2).
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws VentaYaAnulada, AnulacionSoloDesdeElOrigen, VentaConCargo o VentaRegularizada según su estado.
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
    const autorizadaPor = await this.autorizar({ operador, venta, solicitud, delPasado });
    const reversion = { operador, venta, solicitud, motivo, hoy, autorizadaPor };
    const { avisos, destino, mercaderia } = await this.revertir(reversion);
    await this.anular(
      { operador, venta, anterior: mercaderia ? { ...anterior, mercaderia } : anterior },
      { motivo, hoy, autorizacionId: solicitud.autorizacionId, ...destinoParaGuardar(destino) },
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

  /**
   * Gasta la autorización; si la venta es del pasado, quien autorizó también necesita el permiso del momento.
   * @returns quién autorizó.
   */
  private async autorizar(datos: {
    operador: Operador;
    venta: VentaParaAnular;
    solicitud: SolicitudDeAnulacion;
    delPasado: boolean;
  }): Promise<string> {
    const { operador, venta, solicitud, delPasado } = datos;
    const consumida = await this.autorizaciones.gastar(operador, {
      autorizacionId: solicitud.autorizacionId,
      operacion: {
        accion: 'anular_venta',
        cajaId: venta.cajaId,
        referencia: venta.id,
        montoEnCentavos: aCentavos(venta.total),
        reclasificacion: tieneMercaderia(venta) ? reclasificacionDe(solicitud.mercaderia ?? null) : null,
      },
    });
    const { autorizadaPor } = consumida;
    if (autorizadaPor === operador.usuarioId) await this.exigirAutoaprobacionLegitima(operador, venta, delPasado);
    else if (delPasado) await this.exigirPermisoDeQuienAutorizo(operador, autorizadaPor);
    return autorizadaPor;
  }

  private async exigirPermisoDeQuienAutorizo(operador: Operador, autorizadaPor: string): Promise<void> {
    const deQuienAutorizo = await this.dependencias.permisosDeUsuario.enCuenta(autorizadaPor, operador.cuentaId);
    if (!tienePermiso(deQuienAutorizo, PERMISO_ANULAR_TURNO_CERRADO)) throw new AutorizadorSinPermiso();
  }

  /**
   * Quien pide la autorización dice si la venta es del pasado, pero aquí se sabe de verdad: la autoaprobación se vuelve a
   * comprobar con la regla que corresponde a esta venta (otra persona con ese permiso la habría tenido que autorizar).
   */
  private exigirAutoaprobacionLegitima(operador: Operador, venta: VentaParaAnular, delPasado: boolean): Promise<void> {
    const caja = { id: venta.cajaId, clase: venta.claseDeCaja };
    const regla = reglaDeLaSolicitud({ accion: 'anular_venta', delPasado });
    return new Autorizantes(this.dependencias).exigirQueSePuedaAutoaprobar({ operador, caja, regla });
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
    {
      motivo,
      hoy,
      ...datos
    }: Omit<DatosDeAnulacion, 'anuladoPor' | 'motivo' | 'fechaDeAnulacion'> & MomentoDeAnulacion,
  ): Promise<void> {
    const { ventas, auditoria, publicadorDeEventos, avisos } = this.dependencias;
    await avisos.avisarPorAnular(operador, venta.id);
    await ventas.anular(venta.id, { ...datos, anuladoPor: operador.usuarioId, motivo, fechaDeAnulacion: hoy });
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
