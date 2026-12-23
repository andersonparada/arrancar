import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { TurnoDeDevolucionRequerido } from '../../../dominio/errores-de-credito.js';
import { MovimientoDeCaja } from '../../../dominio/movimiento-de-caja.js';
import type { Turno } from '../../../dominio/turno.js';
import type { ReciboPorAnular } from '../../puertos/puertos-de-venta-en-cartera.js';
import { CORRELATIVO_DE_MOVIMIENTOS } from '../movimientos/dependencias-de-movimientos.js';
import type { DependenciasDeAnularRecibo } from './dependencias-de-anular-recibo.js';

/** Los movimientos de caja de un pago y si su turno ya se cerró. */
export interface DineroDelPago {
  movimientos: MovimientoDeCaja[];
  cajaId: string;
  delPasado: boolean;
}

export interface DevolucionDelDinero {
  operador: Operador;
  dinero: DineroDelPago;
  turnoId: string | null;
  motivo: string;
  fecha: string;
}

/**
 * El dinero de un recibo de caja: con el turno abierto, su movimiento se anula; cerrado, sale por una devolución en un
 * turno abierto de la misma caja y el cierre pasado no se toca (§6.3).
 */
export class DineroDelRecibo {
  constructor(private readonly dependencias: DependenciasDeAnularRecibo) {}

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
    const turno = await turnos.bloquear(turnoId, 'compartir');
    if (!turno) throw new RecursoNoEncontrado('El recibo');
    return { movimientos, cajaId, delPasado: turno.instantanea().estado !== 'abierto' };
  }

  async devolver(devolucion: DevolucionDelDinero): Promise<void> {
    if (devolucion.dinero.delPasado) return this.contramovimientos(devolucion);
    const anulacion = { anuladoPor: devolucion.operador.usuarioId, motivo: devolucion.motivo };
    for (const movimiento of devolucion.dinero.movimientos) {
      movimiento.anularDesdeElRecibo();
      await this.dependencias.movimientos.guardarAnulacion(movimiento, anulacion);
    }
  }

  private async contramovimientos(devolucion: DevolucionDelDinero): Promise<void> {
    const turno = await this.turnoDeDevolucion(devolucion);
    for (const original of devolucion.dinero.movimientos) {
      await this.dependencias.movimientos.agregar(await this.contramovimiento(original, turno, devolucion));
    }
  }

  private async turnoDeDevolucion({ turnoId, dinero }: DevolucionDelDinero): Promise<Turno> {
    const turno = turnoId ? await this.dependencias.turnos.bloquear(turnoId, 'compartir') : null;
    if (!turno || turno.instantanea().cajaId !== dinero.cajaId) {
      throw new TurnoDeDevolucionRequerido('El turno del pago ya se cerró: abra uno en la misma caja para devolverlo.');
    }
    turno.exigirAbierto();
    return turno;
  }

  private async contramovimiento(
    original: MovimientoDeCaja,
    turno: Turno,
    { motivo, fecha }: DevolucionDelDinero,
  ): Promise<MovimientoDeCaja> {
    const { medioId, montoEnCentavos, cajaId } = original.instantanea();
    const medio = await this.dependencias.catalogo.medio(medioId);
    const { numero, anio } = await this.dependencias.correlativos.siguiente(CORRELATIVO_DE_MOVIMIENTOS, fecha);
    return MovimientoDeCaja.registrar({
      empresaId: Identificador.desde<'Empresa'>(turno.instantanea().empresaId.valor),
      ...{ turnoId: turno.id.valor, cajaId, numero, anioDeNumero: anio, tipo: 'devolucion' },
      ...{ medioId, montoEnCentavos, claseDelMedio: medio!.clase, movimientoRelacionadoId: original.id.valor },
      ...{ conceptoId: null, tipoDelConcepto: null, descripcion: motivo.slice(0, 200), referencia: null },
      ...{ fotoArchivoId: null, autorizacionId: null, claveDeIdempotencia: null, topeDeGastoEnCentavos: 0 },
    });
  }
}
