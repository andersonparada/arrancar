import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import {
  ReciboConChequeRechazado,
  ReciboDeUnaVenta,
  ReciboSinCaja,
  ReciboYaAnulado,
} from '../../../dominio/errores-de-credito.js';
import { VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { autorizarAnulacion } from '../../apoyo/autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeAnularRecibo } from '../../apoyo/recibos/dependencias-de-anular-recibo.js';
import { DineroDelRecibo, type DineroDelPago } from '../../apoyo/recibos/dinero-del-recibo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { anularUnRecibo } from '../../apoyo/cobros/anular-un-recibo.js';
import { bloquearCargosDe, exigirDineroSinMover } from '../../apoyo/cobros/candados-del-recibo.js';
import { bajandoElDinero, CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import type { ReciboPorAnular } from '../../puertos/puertos-de-venta-en-cartera.js';
import { tienePermiso } from '../../tiene-permiso.js';

export const PERMISO_ANULAR_RECIBO_DE_TURNO_CERRADO = 'cuentas-por-cobrar.pagos.anular-turno-cerrado';
const LARGO_MAXIMO_DEL_MOTIVO = 300;

export interface SolicitudDeAnulacionDeRecibo {
  cobroId: string;
  motivo: string;
  autorizacionId: string | null;
  /** El turno abierto de donde sale el dinero, si el turno del pago ya se cerró. */
  turnoId: string | null;
  /** La referencia de lo que se devuelve sin ser efectivo desde otro turno. */
  referencia?: string | null;
  /** La aceptación de quien responde por el turno de donde sale (`aceptar_devolucion`). */
  autorizacionDeDevolucionId?: string | null;
}

interface Anulacion {
  operador: Operador;
  solicitud: SolicitudDeAnulacionDeRecibo;
  recibos: ReciboPorAnular[];
  motivo: string;
  fecha: string;
}

export class AnularRecibo extends CasoDeUsoConFuncion<SolicitudDeAnulacionDeRecibo, void, AsignacionesDelUsuario> {
  readonly requisito = bajandoElDinero(requiere('cartera'));

  private readonly dinero: DineroDelRecibo;

  constructor(private readonly dependencias: DependenciasDeAnularRecibo) {
    super(dependencias.guardia);
    this.dinero = new DineroDelRecibo(dependencias);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /**
   * Anula el pago de un cliente desde su recibo, con todos los recibos de su grupo (§6.3): la deuda vuelve, los ajustes
   * que dependían de él se anulan y el dinero se anula o se devuelve según el turno. Los recibos quedan con su número.
   * @throws RecursoNoEncontrado, ReciboYaAnulado, ReciboConChequeRechazado, ReciboDeUnaVenta, ReciboSinCaja o
   * TurnoDeDevolucionRequerido.
   * @throws AccesoDenegado, AutorizacionRequerida, AutorizacionInvalida o AutorizadorSinPermiso.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeAnulacionDeRecibo,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<void> {
    const motivo = motivoValido(solicitud.motivo);
    const recibos = await this.anulables(solicitud.cobroId);
    await this.bloquearLoQueCuelga(recibos);
    const dinero = await this.dinero.delPago(recibos);
    if (dinero.delPasado && !tienePermiso(asignaciones, PERMISO_ANULAR_RECIBO_DE_TURNO_CERRADO)) {
      throw new AccesoDenegado('Anular un recibo de un turno cerrado exige un permiso especial.');
    }
    const fecha = await this.dependencias.reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    const anulacion = { operador, solicitud, recibos, motivo, fecha };
    const autorizadorId = await this.autorizar(anulacion, dinero);
    await this.dinero.devolver({
      ...{ operador, dinero, motivo, fecha, autorizadorId, cobroId: solicitud.cobroId },
      turnoId: solicitud.turnoId,
      referencia: solicitud.referencia ?? null,
      autorizacionDeDevolucionId: solicitud.autorizacionDeDevolucionId ?? null,
    });
    await this.anularLosRecibos(anulacion);
  }

  private async anularLosRecibos({ operador, solicitud, recibos, motivo, fecha }: Anulacion): Promise<void> {
    const { autorizacionId } = solicitud;
    const { deshacer, publicadorEventos } = this.dependencias;
    for (const { cobroId } of recibos) {
      await publicadorEventos.publicar(
        await anularUnRecibo(deshacer, operador, { cobroId, motivo, fecha, autorizacionId }),
      );
    }
  }

  /** Los cargos antes que el turno, en el orden de candados del módulo; después se revisa que nada se haya movido. */
  private async bloquearLoQueCuelga(recibos: ReciboPorAnular[]): Promise<void> {
    const cobroIds = recibos.map((recibo) => recibo.cobroId);
    await bloquearCargosDe(this.dependencias.deshacer, cobroIds);
    await exigirDineroSinMover(this.dependencias.deshacer, cobroIds);
  }

  private async anulables(cobroId: string): Promise<ReciboPorAnular[]> {
    const delGrupo = await this.dependencias.recibos.delPago(cobroId);
    if (delGrupo.length === 0) throw new RecursoNoEncontrado('El recibo');
    if (delGrupo.some((recibo) => recibo.ventaId)) {
      throw new ReciboDeUnaVenta('Este recibo nació de una venta: se anula anulando la venta.');
    }
    const vigentes = delGrupo.filter((recibo) => recibo.estado === 'vigente');
    if (delGrupo.every((recibo) => recibo.estado === 'rechazado')) throw new ReciboConChequeRechazado();
    if (vigentes.length === 0) throw new ReciboYaAnulado('El recibo ya está anulado.');
    if (vigentes.some((recibo) => !recibo.movimientoDeCajaId)) {
      throw new ReciboSinCaja('Los cobros registrados fuera de la caja todavía no se anulan desde aquí.');
    }
    return vigentes;
  }

  private async autorizar({ operador, solicitud, recibos }: Anulacion, dinero: DineroDelPago): Promise<string> {
    const caja = await this.dependencias.cajas.buscar(Identificador.desde<'Caja'>(dinero.cajaId));
    if (!caja) throw new RecursoNoEncontrado('La caja');
    return autorizarAnulacion(this.dependencias, {
      ...{ operador, accion: 'anular_recibo', referencia: solicitud.cobroId },
      caja: { id: dinero.cajaId, clase: caja.instantanea().clase },
      montoEnCentavos: recibos.reduce((suma, recibo) => suma + recibo.montoCentavos, 0),
      autorizacionId: solicitud.autorizacionId,
      permisoDelPasado: dinero.delPasado ? PERMISO_ANULAR_RECIBO_DE_TURNO_CERRADO : null,
    });
  }
}

function motivoValido(texto: string): string {
  const motivo = texto.trim();
  if (!motivo || motivo.length > LARGO_MAXIMO_DEL_MOTIVO) {
    throw new VentaInvalida(`Escriba el motivo de la anulación (hasta ${LARGO_MAXIMO_DEL_MOTIVO} caracteres).`);
  }
  return motivo;
}
