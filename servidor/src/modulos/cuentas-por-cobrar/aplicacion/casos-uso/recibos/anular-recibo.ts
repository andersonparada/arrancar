import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { ReciboDeUnaVenta, ReciboSinCaja, ReciboYaAnulado } from '../../../dominio/errores-de-credito.js';
import { VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { CobroAnulado } from '../../../dominio/eventos-de-ventas.js';
import { autorizarAnulacion } from '../../apoyo/autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeAnularRecibo } from '../../apoyo/recibos/dependencias-de-anular-recibo.js';
import { DineroDelRecibo, type DineroDelPago } from '../../apoyo/recibos/dinero-del-recibo.js';
import { RECURSO_DE_COBROS } from '../../apoyo/ventas/reversion-de-cartera.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import type { CobrosAnulados, ReciboPorAnular } from '../../puertos/puertos-de-venta-en-cartera.js';
import { tienePermiso } from '../../tiene-permiso.js';

export const PERMISO_ANULAR_RECIBO_DE_TURNO_CERRADO = 'cuentas-por-cobrar.pagos.anular-turno-cerrado';
const LARGO_MAXIMO_DEL_MOTIVO = 300;

export interface SolicitudDeAnulacionDeRecibo {
  cobroId: string;
  motivo: string;
  autorizacionId: string | null;
  /** El turno abierto de donde sale el dinero, si el turno del pago ya se cerró. */
  turnoId: string | null;
}

interface Anulacion {
  operador: Operador;
  solicitud: SolicitudDeAnulacionDeRecibo;
  recibos: ReciboPorAnular[];
  motivo: string;
  fecha: string;
}

export class AnularRecibo extends CasoDeUsoConFuncion<SolicitudDeAnulacionDeRecibo, void, AsignacionesDelUsuario> {
  readonly requisito = requiere('cartera');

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
   * @throws RecursoNoEncontrado, ReciboYaAnulado, ReciboDeUnaVenta, ReciboSinCaja, TurnoDeDevolucionRequerido.
   * @throws AccesoDenegado, AutorizacionRequerida, AutorizacionInvalida o AutorizadorSinPermiso.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeAnulacionDeRecibo,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<void> {
    const motivo = motivoValido(solicitud.motivo);
    const recibos = await this.anulables(solicitud.cobroId);
    const dinero = await this.dinero.delPago(recibos);
    if (dinero.delPasado && !tienePermiso(asignaciones, PERMISO_ANULAR_RECIBO_DE_TURNO_CERRADO)) {
      throw new AccesoDenegado('Anular un recibo de un turno cerrado exige un permiso especial.');
    }
    const fecha = await this.dependencias.reloj.hoy(operador);
    const anulacion = { operador, solicitud, recibos, motivo, fecha };
    await this.autorizar(anulacion, dinero);
    await this.dinero.devolver({ operador, dinero, turnoId: solicitud.turnoId, motivo, fecha });
    const anulados = await this.dependencias.anulacion.anular(
      recibos.map((recibo) => recibo.cobroId),
      { anuladoPor: operador.usuarioId, motivo, fecha },
    );
    await this.soltarLosCargos(operador, anulados.cargoIds);
    await this.dejarRastro(anulacion, anulados);
  }

  private async anulables(cobroId: string): Promise<ReciboPorAnular[]> {
    const delGrupo = await this.dependencias.anulacion.delPago(cobroId);
    if (delGrupo.length === 0) throw new RecursoNoEncontrado('El recibo');
    if (delGrupo.some((recibo) => recibo.pagoDeVentaId)) {
      throw new ReciboDeUnaVenta('Este recibo nació de una venta: se anula anulando la venta.');
    }
    const vigentes = delGrupo.filter((recibo) => recibo.estado === 'vigente');
    if (vigentes.length === 0) throw new ReciboYaAnulado('El recibo ya está anulado.');
    if (vigentes.some((recibo) => !recibo.movimientoDeCajaId)) {
      throw new ReciboSinCaja('Los cobros registrados fuera de la caja todavía no se anulan desde aquí.');
    }
    return vigentes;
  }

  private async autorizar({ operador, solicitud, recibos }: Anulacion, dinero: DineroDelPago): Promise<void> {
    const caja = await this.dependencias.cajas.buscar(Identificador.desde<'Caja'>(dinero.cajaId));
    if (!caja) throw new RecursoNoEncontrado('La caja');
    await autorizarAnulacion(this.dependencias, {
      ...{ operador, accion: 'anular_recibo', referencia: solicitud.cobroId },
      caja: { id: dinero.cajaId, clase: caja.instantanea().clase },
      montoEnCentavos: recibos.reduce((suma, recibo) => suma + recibo.montoCentavos, 0),
      autorizacionId: solicitud.autorizacionId,
      permisoDelPasado: dinero.delPasado ? PERMISO_ANULAR_RECIBO_DE_TURNO_CERRADO : null,
    });
  }

  /** El cargo que se queda sin movimientos vuelve a quedar pendiente en Libro de ventas. */
  private async soltarLosCargos(operador: Operador, cargoIds: readonly string[]): Promise<void> {
    const { documentos, movimientosDeDocumentos, libro } = this.dependencias;
    for (const cargoId of cargoIds) {
      const cargo = await documentos.buscarPorId(cargoId, true);
      if (!cargo || cargo.estado !== 'vigente' || !cargo.documentoId) continue;
      if (!(await movimientosDeDocumentos.tieneMovimientosVigentes(cargo))) {
        await libro.marcar(operador, cargo.documentoId, false);
      }
    }
  }

  private async dejarRastro(
    { operador, recibos, motivo, fecha }: Anulacion,
    { ajustes }: CobrosAnulados,
  ): Promise<void> {
    const { auditoria, publicadorEventos } = this.dependencias;
    const rastro = { accion: 'anular', motivo } as const;
    for (const recibo of recibos) {
      await auditoria.registrar({
        ...rastro,
        ...{ recurso: RECURSO_DE_COBROS, registroId: recibo.cobroId, anterior: recibo },
      });
    }
    for (const ajuste of ajustes) {
      await auditoria.registrar({
        ...rastro,
        ...{ recurso: 'cuentas-por-cobrar.ajustes', registroId: ajuste.id, anterior: ajuste },
      });
    }
    await publicadorEventos.publicar(
      recibos.map(
        ({ cobroId, clienteId, montoCentavos }) =>
          new CobroAnulado({ empresaId: operador.empresaId, fecha, cobroId, clienteId, montoCentavos }),
      ),
    );
  }
}

function motivoValido(texto: string): string {
  const motivo = texto.trim();
  if (!motivo || motivo.length > LARGO_MAXIMO_DEL_MOTIVO) {
    throw new VentaInvalida(`Escriba el motivo de la anulación (hasta ${LARGO_MAXIMO_DEL_MOTIVO} caracteres).`);
  }
  return motivo;
}
