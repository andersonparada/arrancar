import '../../../../core/contratos/bancos-movimientos.contratos.js';
import type { DatosDeMovimientoEnElEvento } from '../../../../core/contratos/bancos-movimientos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { exigirComisionSinFactura } from './bancos-comisiones.js';
import { lineasDeMovimiento, lineasDeReclasificacion, soloCambiaElTercero } from './bancos-lineas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_MOVIMIENTOS_DE_BANCOS = 'bancos.movimientos';

function exigirVersionUno(evento: EventoParaRegla): void {
  if (evento.version !== 1) throw new VersionNoSoportada(evento.nombre, evento.version);
}

function documentoDelBanco(datos: DatosDeMovimientoEnElEvento): string {
  const numero = datos.numero === null ? '' : ` ${datos.numero}`;
  if (datos.tipo === 'cheque') return `Cheque${numero}${datos.beneficiario ? ` a ${datos.beneficiario}` : ''}`;
  return `Nota de ${datos.tipo === 'credito' ? 'crédito' : 'débito'}${numero}`;
}

/** El documento del banco y su concepto, para saber de qué fue sin abrir el movimiento. */
function glosaDelMovimiento(datos: DatosDeMovimientoEnElEvento): string {
  const conceptos = [...new Set(datos.conceptos.flatMap(({ nombre }) => (nombre ? [nombre] : [])))];
  const de = conceptos.length > 0 ? `: ${conceptos.join(', ')}` : '';
  return glosaDe(`${documentoDelBanco(datos)}${de}`);
}

/** La referencia opaca y la glosa sin nombres con que se reserva lo que caiga en retenciones a terceros (P-14). */
const retencionesDe = (movimientoId: string, glosa: string) => ({
  glosa,
  referencia: `RET-${movimientoId.slice(0, 8).toUpperCase()}`,
});

/** La partida de un movimiento sin origen (§7); `null` si no movió dinero. */
function partidaDelMovimiento(datos: DatosDeMovimientoEnElEvento, nombre: string): PartidaPlanificada | null {
  if (datos.montoCentavos <= 0) return null;
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDelMovimiento(datos),
    origen: { modulo: RECURSO_DE_MOVIMIENTOS_DE_BANCOS, documentoId: datos.movimientoId },
    lineas: lineasDeMovimiento(datos, nombre),
    // Sin el beneficiario ni el concepto, que en una retención a terceros pueden decir de quién es un embargo.
    retenciones: retencionesDe(datos.movimientoId, glosaDe(documentoDelBanco({ ...datos, beneficiario: null }))),
  };
}

/**
 * Una nota de crédito o débito, o un cheque sin origen (§7): el banco contra el concepto de cada parte. Los intereses
 * llevan el ISR que retuvo el banco como gasto (E-3) y lo marcado para Cuentas por pagar espera en `pagos_por_aplicar`.
 */
export class ReglaDeMovimientoRegistrado implements ReglaDeHecho {
  readonly nombres = ['bancos.movimiento_registrado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    exigirVersionUno(evento);
    const datos = datosDelEvento<EventosDominio['bancos.movimiento_registrado']>(evento);
    exigirComisionSinFactura(datos, contexto);
    const partida = partidaDelMovimiento(datos, evento.nombre);
    return partida ? { tipo: 'partida', partida } : { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
  }
}

/**
 * Corregir una nota (monto o fecha): se deshace la partida anterior (se anula si su período está abierto, y si no se
 * reversa) y se contabiliza la nueva con la fecha nueva. Si lo contable no cambió (por ejemplo solo la referencia), no hay
 * partida.
 */
export class ReglaDeMovimientoCorregido implements ReglaDeHecho {
  readonly nombres = ['bancos.movimiento_corregido'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    exigirVersionUno(evento);
    const { antes, despues } = datosDelEvento<EventosDominio['bancos.movimiento_corregido']>(evento);
    exigirComisionSinFactura(despues, contexto);
    const anterior = partidaDelMovimiento(antes, evento.nombre);
    const nueva = partidaDelMovimiento(despues, evento.nombre);
    if (sinCambioContable(anterior, nueva)) return { tipo: 'sin_partida', fechaDelHecho: despues.fecha };
    const cancelacion = {
      fechaDelHecho: despues.fecha,
      origen: { modulo: RECURSO_DE_MOVIMIENTOS_DE_BANCOS, documentoId: despues.movimientoId },
      cancelacion: { forma: 'cancelar', sinVeto: true } as const,
      motivo: 'Movimiento corregido en Bancos',
    };
    if (!nueva) return { tipo: 'cancelacion', cancelacion };
    return { tipo: 'correccion', cancelacion, partida: nueva };
  }
}

const igual = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

function sinCambioContable(anterior: PartidaPlanificada | null, nueva: PartidaPlanificada | null): boolean {
  if (!anterior || !nueva) return false;
  return anterior.fechaDelHecho === nueva.fechaDelHecho && igual(anterior.lineas, nueva.lineas);
}

/**
 * Si un `bancos.movimiento_corregido` no tocó nada contable (solo la referencia, por ejemplo): no asienta nada, así que
 * tampoco reemplaza lo que asentó la corrección anterior.
 */
export function corrigeSinCambioContable(evento: EventoParaRegla): boolean {
  const { antes, despues } = datosDelEvento<EventosDominio['bancos.movimiento_corregido']>(evento);
  return sinCambioContable(partidaDelMovimiento(antes, evento.nombre), partidaDelMovimiento(despues, evento.nombre));
}

export const EVENTO_DE_RECLASIFICACION = 'bancos.movimiento_reclasificado';

/**
 * Cambiar el concepto, el desglose o el tercero de un movimiento (también marcar o desmarcar una nota): una partida que
 * pasa el monto de la cuenta de los conceptos viejos a la de los nuevos. Si caen en la misma cuenta y con el mismo
 * tercero, o si el movimiento ya está revertido (su partida y su reversa se compensan), o si no tiene partida vigente
 * (anulado sin inverso, o anterior al inicio de la contabilidad), no hay partida. De qué cuenta sale lo viejo y qué pasa
 * si el movimiento es de otro año lo decide `ReclasificadorDeMovimiento` (CT-ORI-n).
 */
export class ReglaDeMovimientoReclasificado implements ReglaDeHecho {
  readonly nombres = [EVENTO_DE_RECLASIFICACION] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionUno(evento);
    const datos = datosDelEvento<EventosDominio['bancos.movimiento_reclasificado']>(evento);
    if (datos.revertido) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return { tipo: 'partida', partida: partidaDeReclasificacion(datos) };
  }
}

/**
 * Asignar solo el tercero lleva la fecha del movimiento (o el primer día abierto, si su mes ya cerró): el auxiliar de
 * ese mes es el que se integra al cierre y los saldos de las cuentas no cambian en ninguna fecha.
 */
function partidaDeReclasificacion(datos: EventosDominio['bancos.movimiento_reclasificado']): PartidaPlanificada {
  const antes = { conceptos: datos.conceptosAntes, marcado: datos.marcadoAntes, terceroId: datos.terceroAntes };
  const despues = {
    conceptos: datos.conceptosDespues,
    marcado: datos.marcadoDespues,
    terceroId: datos.terceroDespues,
  };
  const soloElTercero = soloCambiaElTercero(antes, despues);
  const glosa = glosaDe(
    soloElTercero ? 'Asignación de tercero a un movimiento bancario' : 'Reclasificación de un movimiento bancario',
  );
  return {
    fechaDelHecho: soloElTercero ? datos.fechaOriginal : datos.fecha,
    glosa,
    origen: { modulo: RECURSO_DE_MOVIMIENTOS_DE_BANCOS, documentoId: datos.movimientoId },
    lineas: lineasDeReclasificacion({ tipo: datos.tipo, antes, despues }),
    soloSiCambiaDeCuenta: true,
    reclasificaElMovimiento: true,
    soloConPartidaVigente: true,
    soloElTercero,
    retenciones: retencionesDe(datos.movimientoId, glosa),
  };
}
