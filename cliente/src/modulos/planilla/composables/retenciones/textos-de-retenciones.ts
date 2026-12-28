/** Cómo se dice lo retenido: por qué está frenado, por qué no se puede pagar y qué pide prisa. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  FaltaInformar,
  FrenoDeLaLinea,
  Impedimento,
  Retencion,
  Situacion,
} from '../../servicios/retenciones.tipos';
import { estaFrenada } from './grupos-de-retencion';

const FRENOS: Record<FrenoDeLaLinea, string> = {
  no_pagar:
    'Hay una orden de no pagar. Para entregar lo de este período, registre en la ficha de la orden la resolución ' +
    'posterior que manda entregarlo y pida la liberación: cada período se pide aparte y lo autoriza otra persona.',
  oficio_de_alimentos:
    'El oficio de unos alimentos no está claro o falta completar sus datos. No entregue este dinero: complételos o ' +
    'pida al juzgado que lo aclare. Si ya pidió la corrección, falta que otra persona la autorice.',
  alimentos_lo_alcanzan:
    'Llegó una orden de alimentos que alcanza o puede alcanzar este dinero. No lo entregue: hace falta una resolución ' +
    'del juzgado.',
};

const SITUACIONES: Record<Situacion, string> = {
  por_aclarar: 'Por aclarar: el juzgado no ha dicho a quién o qué hacer con el dinero.',
  tras_el_cese:
    'Se retuvo después de que la orden dejó de regir. No lo entregue. Primero termine la orden si sigue vigente: si no, ' +
    'la planilla vuelve a retener. Si la persona aún no ha cobrado, anule la planilla y calcúlela de nuevo. Si ya cobró, ' +
    'con el levantamiento anotado puede pedir devolvérselo.',
  orden_por_error:
    'Esta orden se terminó, o se pidió terminar, por error de registro. Lo ya retenido no se entrega al acreedor: ' +
    'pida devolvérselo al trabajador.',
};

const TRAS_EL_CESE_LIBERADO = 'Se retuvo después de que la orden dejó de regir. Ya se autorizó liberarlo.';
const TRAS_EL_CESE_LIBERADO_EN_PARTE =
  'Se retuvo después de que la orden dejó de regir. Ya se autorizó liberar una parte; lo demás no lo entregue: ' +
  'puede pedir devolvérselo al trabajador o pedir instrucciones al juzgado.';

const IMPEDIMENTOS: Record<Impedimento, string> = {
  orden_por_completar: 'Complete los datos de la orden antes de pagar lo que retuvo.',
  entrega_sin_decir: 'El oficio no dice a quién entregar: pida al juzgado que lo aclare y anote su respuesta.',
  orden_por_error: 'Lo retenido por esta orden no se entrega: se devuelve al trabajador cuando se autorice.',
  tras_el_cese: 'Solo se paga con una liberación autorizada.',
  destino_no_deja_pagar: 'La resolución que rige no permite pagar este dinero.',
};

const POR_QUE_NO: Record<string, string> = {
  registro_la_orden: 'usted registró la orden',
  aprobo_la_planilla: 'usted aprobó la planilla',
  fijo_el_receptor: 'usted puso a quién se entrega',
  autorizo_el_cambio: 'usted autorizó el cambio de a quién se entrega',
  registro_el_destino: 'usted registró la resolución que dice qué hacer con el dinero',
  no_consta: 'no consta quién registró o aprobó, así que no se puede comprobar que paga otra persona',
  paga_quien_libero: 'usted autorizó la liberación',
};

/** Lo de una orden puesta por error no sale con ninguna resolución: no se pide liberar. */
export const sePuedePedirLiberacion = (linea: Retencion): boolean =>
  linea.frenado !== null &&
  (estaFrenada(linea) || (linea.puedePasarse && Number(linea.porPagar) > 0)) &&
  linea.situacion !== 'orden_por_error';

/** Lo que dice el botón: pedir liberación, pasar lo retenido a la otra orden, o las dos cosas. */
export const textoDeLiberar = (linea: Retencion): string => {
  if (!linea.puedePasarse) return 'Pedir liberación';
  return estaFrenada(linea) ? 'Liberar o pasar lo retenido' : 'Pasar lo retenido a la otra orden';
};

/** Lo que de la línea ya pasó a otra orden. */
function loQuePaso({ reasignado, reasignadoA }: Retencion): string[] {
  if (!Number(reasignado ?? 0)) return [];
  return [`${formatearMonto(reasignado)} pasaron a la orden ${reasignadoA.join(', ')}.`];
}

/** Qué frena lo que está frenado; sin otra causa, falta la resolución. */
export function porQueEstaFrenado(linea: Retencion): string[] {
  // Lo de una orden puesta por error no sale con ninguna resolución: decir otra causa confundiría.
  if (!estaFrenada(linea) || linea.situacion === 'orden_por_error') return [];
  const causas = linea.frenos.map((freno) => FRENOS[freno]);
  return causas.length ? causas : ['Falta la resolución del juzgado.'];
}

/** Tras el cese y ya liberado todo, «no lo entregue» contradiría la autorización. */
function textoDeLaSituacion(linea: Retencion, situacion: Situacion): string {
  if (situacion !== 'tras_el_cese' || Number(linea.liberada.monto ?? 0) <= 0) return SITUACIONES[situacion];
  return estaFrenada(linea) ? TRAS_EL_CESE_LIBERADO_EN_PARTE : TRAS_EL_CESE_LIBERADO;
}

/** «No la paga usted porque registró la orden y aprobó la planilla», por las dos partes. */
function porQueNoLaPaga({ sinDisputa, liberada }: Retencion): string[] {
  const motivos = [...new Set([...sinDisputa.porQueNo, ...liberada.porQueNo])].map((m) => POR_QUE_NO[m] ?? m);
  if (!motivos.length) return [];
  const conExcepcion = sinDisputa.conExcepcion;
  const que = conExcepcion ? 'Puede pagarlo solo anotando la excepción, porque' : 'Debe pagarlo otra persona, porque';
  const lista = [motivos.slice(0, -1).join(', '), motivos.at(-1)].filter(Boolean).join(' y ');
  return [`${que} ${lista}.`];
}

/** Todo lo que conviene leer de una línea antes de pagarla. */
export function explicacionesDeLaLinea(linea: Retencion): string[] {
  const { situacion, impedimento, liberacionFrenada, avisos } = linea;
  const delImpedimento = impedimento && impedimento !== situacion ? [IMPEDIMENTOS[impedimento]] : [];
  const deLaLiberacion = liberacionFrenada
    ? [`${liberacionFrenada.detalle} Hoy se libera ${formatearMonto(liberacionFrenada.seLiberaHoy)}.`]
    : [];
  return [
    ...loQuePaso(linea),
    ...porQueEstaFrenado(linea),
    ...(situacion ? [textoDeLaSituacion(linea, situacion)] : []),
    ...delImpedimento,
    ...porQueNoLaPaga(linea),
    ...deLaLiberacion,
    ...avisos.map(({ detalle }) => detalle),
  ];
}

/**
 * Lo urgente que no sale en «Todo lo pendiente» (unos alimentos en cero no tienen nada por pagar): se dice arriba.
 * Nulo si no hay.
 */
export function avisoDeUrgentes(faltaInformar: readonly FaltaInformar[]): string | null {
  const urgentes = faltaInformar.filter(({ urgente }) => urgente);
  if (!urgentes.length) return null;
  const nombres = [...new Set(urgentes.map((u) => `${u.referencia ?? 'Orden'} de ${u.trabajador.nombre}`))];
  const otros = nombres.length > 3 ? ` y ${nombres.length - 3} más` : '';
  return `Urgente: falta informar al juzgado. ${nombres.slice(0, 3).join(', ')}${otros}.`;
}
