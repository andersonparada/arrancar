import '../../../../core/contratos/bancos-movimientos.contratos.js';
import type { FormaDeAnulacion } from '../../../../core/contratos/bancos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { COSTO_ASIGNADO_A_CULTIVOS } from '../costo-dependiente.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type FormaDeCancelacion,
  type OrigenDePartida,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { RECURSO_DE_MOVIMIENTOS_DE_BANCOS } from './bancos-movimientos.js';
import { RECURSO_DE_TRANSFERENCIAS_DE_BANCOS } from './bancos-transferencias.js';

function exigirVersionUno(evento: EventoParaRegla): void {
  if (evento.version !== 1) throw new VersionNoSoportada(evento.nombre, evento.version);
}

/** Sin inverso el movimiento «nunca existió» (se anula su partida, o veto si el período cerró); con inverso se reversa. */
const cancelacionDe = (forma: FormaDeAnulacion): FormaDeCancelacion =>
  forma === 'sin_inverso' ? { forma: 'cancelar', sinVeto: false } : { forma: 'reversar' };

const deMovimiento = (documentoId: string): OrigenDePartida => ({
  modulo: RECURSO_DE_MOVIMIENTOS_DE_BANCOS,
  documentoId,
});

/** Anular una nota o un cheque: la fecha es la del inverso o, sin inverso, la de hoy. */
export class ReglaDeMovimientoAnulado implements ReglaDeHecho {
  readonly nombres = ['bancos.movimiento_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionUno(evento);
    const datos = datosDelEvento<EventosDominio['bancos.movimiento_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: deMovimiento(datos.movimientoId),
        cancelacion: cancelacionDe(datos.forma),
        motivo: 'Movimiento anulado en Bancos',
        costoDependiente: COSTO_ASIGNADO_A_CULTIVOS,
      },
    };
  }
}

/** Anular una transferencia: se deshace su única partida (las dos notas no tienen partida propia). */
export class ReglaDeTransferenciaAnulada implements ReglaDeHecho {
  readonly nombres = ['bancos.transferencia_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionUno(evento);
    const datos = datosDelEvento<EventosDominio['bancos.transferencia_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_TRANSFERENCIAS_DE_BANCOS, documentoId: datos.transferenciaId },
        cancelacion: cancelacionDe(datos.forma),
        motivo: 'Transferencia anulada en Bancos',
      },
    };
  }
}

/**
 * Una nota eliminada, un cheque blanqueado o las notas de una transferencia eliminada «nunca existieron»: se anula la
 * partida. De una transferencia llegan dos eventos (uno por nota); el segundo ya no encuentra partida y queda sin ella.
 */
export class ReglaDeMovimientoEliminado implements ReglaDeHecho {
  readonly nombres = ['bancos.movimiento_eliminado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionUno(evento);
    const datos = datosDelEvento<EventosDominio['bancos.movimiento_eliminado']>(evento);
    const deTransferencia = datos.causa === 'transferencia_eliminada' && datos.transferenciaId !== null;
    const origen = deTransferencia
      ? { modulo: RECURSO_DE_TRANSFERENCIAS_DE_BANCOS, documentoId: datos.transferenciaId as string }
      : deMovimiento(datos.movimientoId);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaOriginal,
        origen,
        cancelacion: { forma: 'cancelar', sinVeto: false },
        motivo: 'Movimiento eliminado en Bancos',
        // A las notas de una transferencia no se les asigna costo (concepto de sistema).
        costoDependiente: deTransferencia ? undefined : COSTO_ASIGNADO_A_CULTIVOS,
      },
    };
  }
}

/**
 * Se anuló un cheque posfechado de la carga inicial que ya no es de ningún pago. Sin partida de origen: si la
 * contabilidad tiene el banco rebajado por él, lo devuelve `AnulacionDelPosfechado`.
 */
export class ReglaDeChequePosfechadoAnulado implements ReglaDeHecho {
  readonly nombres = ['bancos.cheque_posfechado_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionUno(evento);
    const datos = datosDelEvento<EventosDominio['bancos.cheque_posfechado_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: deMovimiento(datos.movimientoId),
        cancelacion: cancelacionDe(datos.forma),
        motivo: 'Cheque de apertura anulado en Bancos',
      },
    };
  }
}
