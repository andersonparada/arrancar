import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TurnoDeDevolucionRequerido } from '../../../dominio/errores-de-credito.js';
import { DatosDeDevolucionIncompletos } from '../../../dominio/errores-de-devolucion-de-caja.js';
import type { MovimientoDeCaja } from '../../../dominio/movimiento-de-caja.js';
import type { Turno } from '../../../dominio/turno.js';
import type { ReciboPorAnular } from '../../puertos/puertos-de-venta-en-cartera.js';
import { SalidaPorDevolucion, type DineroPorDevolver } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { DependenciasDeAnularRecibo } from './dependencias-de-anular-recibo.js';

/** Los movimientos de caja de un pago, el turno donde entraron y si ya se cerró. */
export interface DineroDelPago {
  movimientos: MovimientoDeCaja[];
  cajaId: string;
  turno: Turno;
  delPasado: boolean;
}

export interface DevolucionDelDinero {
  operador: Operador;
  dinero: DineroDelPago;
  turnoId: string | null;
  cobroId: string;
  motivo: string;
  fecha: string;
  referencia: string | null;
  autorizacionDeDevolucionId: string | null;
  autorizadorId: string;
}

/**
 * El dinero de un recibo de caja: con el turno abierto, su movimiento se anula; cerrado, sale por una devolución en un
 * turno abierto de la misma caja y el cierre pasado no se toca (§6.3). En los dos casos el cajón debe alcanzar.
 */
export class DineroDelRecibo {
  private readonly salida: SalidaPorDevolucion;

  constructor(private readonly dependencias: DependenciasDeAnularRecibo) {
    this.salida = new SalidaPorDevolucion(dependencias);
  }

  /** @throws RecursoNoEncontrado si el operador no ve la caja. */
  async delPago(recibos: readonly ReciboPorAnular[]): Promise<DineroDelPago> {
    const { movimientos: repositorio, turnos } = this.dependencias;
    const movimientos: MovimientoDeCaja[] = [];
    for (const recibo of recibos) {
      const movimiento = await repositorio.bloquear(recibo.movimientoDeCajaId!);
      if (!movimiento) throw new RecursoNoEncontrado('El recibo');
      movimientos.push(movimiento);
    }
    const { turnoId, cajaId } = movimientos[0]!.instantanea();
    const turno = await turnos.bloquear(turnoId, 'actualizar');
    if (!turno) throw new RecursoNoEncontrado('El recibo');
    return { movimientos, cajaId, turno, delPasado: turno.instantanea().estado !== 'abierto' };
  }

  async devolver(devolucion: DevolucionDelDinero): Promise<void> {
    if (devolucion.dinero.delPasado) return this.contramovimientos(devolucion);
    const anulacion = { anuladoPor: devolucion.operador.usuarioId, motivo: devolucion.motivo };
    for (const movimiento of devolucion.dinero.movimientos) {
      movimiento.anularDesdeElRecibo();
      await this.dependencias.movimientos.guardarAnulacion(movimiento, anulacion);
    }
    await this.salida.exigirEfectivo(devolucion.dinero.turno, []);
  }

  private async contramovimientos(devolucion: DevolucionDelDinero): Promise<void> {
    const turno = await this.turnoDeDevolucion(devolucion);
    const salidas = await this.salidasDe(devolucion);
    const aceptacionId = await this.salida.exigirAceptacion({
      ...{ operador: devolucion.operador, turno, documentoId: devolucion.cobroId, salidas },
      autorizacionId: devolucion.autorizacionDeDevolucionId,
      autorizadorDeLaAnulacion: devolucion.autorizadorId,
    });
    await this.salida.exigirEfectivo(turno, salidas);
    const { motivo, fecha } = devolucion;
    await this.salida.registrar({ turno, salidas, motivo, fecha, aceptacionId });
  }

  private async turnoDeDevolucion({ turnoId, dinero }: DevolucionDelDinero): Promise<Turno> {
    const turno = turnoId ? await this.dependencias.turnos.bloquear(turnoId, 'actualizar') : null;
    if (!turno || turno.instantanea().cajaId !== dinero.cajaId) {
      throw new TurnoDeDevolucionRequerido('El turno del pago ya se cerró: abra uno en la misma caja para devolverlo.');
    }
    turno.exigirAbierto();
    return turno;
  }

  private async salidasDe({ dinero, referencia }: DevolucionDelDinero): Promise<DineroPorDevolver[]> {
    const salidas: DineroPorDevolver[] = [];
    for (const original of dinero.movimientos) {
      const { medioId, montoEnCentavos } = original.instantanea();
      const esEfectivo = (await this.dependencias.catalogo.medio(medioId))?.clase === 'efectivo';
      const anotada = referencia?.trim() || null;
      if (!esEfectivo && !anotada) {
        throw new DatosDeDevolucionIncompletos('Anote la referencia de la devolución que no es en efectivo.');
      }
      salidas.push({
        ...{ medioId, esEfectivo, montoCentavos: montoEnCentavos },
        ...{ movimientoRelacionadoId: original.id.valor, referencia: esEfectivo ? null : anotada },
      });
    }
    return salidas;
  }
}
