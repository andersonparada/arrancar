/** Cómo se dice lo retenido: por qué está frenado, por qué no se puede pagar y qué pide prisa. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { FrenoDeLaLinea, Impedimento, Retencion, Situacion } from '../../servicios/retenciones.tipos';

const FRENOS: Record<FrenoDeLaLinea, string> = {
  no_pagar: 'Hay una orden de no pagar.',
  oficio_de_alimentos: 'Falta aclarar el oficio de alimentos.',
};

const SITUACIONES: Record<Situacion, string> = {
  por_aclarar: 'Por aclarar: el juzgado no ha dicho a quién o qué hacer con el dinero.',
  tras_el_cese:
    'Se retuvo después de que la orden dejó de regir. Si nadie ha cobrado, anule la planilla; si no, avise al juzgado y ' +
    'pida instrucciones.',
  orden_por_error: 'La orden se terminó, o se pidió terminar, por error de registro.',
};

const IMPEDIMENTOS: Record<Impedimento, string> = {
  orden_por_completar: 'Complete los datos de la orden antes de pagar lo que retuvo.',
  entrega_sin_decir: 'El oficio no dice a quién entregar: pida al juzgado que lo aclare y anote su respuesta.',
  orden_por_error: 'Lo retenido por esta orden no se entrega ni se devuelve todavía.',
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

const frenado = ({ enDisputa }: Retencion): boolean => Number(enDisputa ?? 0) > 0;

/** Qué frena lo que está en disputa; sin otra causa, falta la resolución. */
export function porQueEstaFrenado(linea: Retencion): string[] {
  if (!frenado(linea)) return [];
  const causas = linea.frenos.map((freno) => FRENOS[freno]);
  return causas.length ? causas : ['Falta la resolución del juzgado.'];
}

/** «No la paga usted porque registró la orden y aprobó la planilla», por las dos partes. */
function porQueNoLaPaga({ sinDisputa, liberada }: Retencion): string[] {
  const motivos = [...new Set([...sinDisputa.porQueNo, ...liberada.porQueNo])].map((m) => POR_QUE_NO[m] ?? m);
  if (!motivos.length) return [];
  const conExcepcion = sinDisputa.conExcepcion;
  const que = conExcepcion ? 'Puede pagarlo solo anotando la excepción, porque' : 'Debe pagarlo otra persona, porque';
  return [`${que} ${motivos.join(', ')}.`];
}

/** Todo lo que conviene leer de una línea antes de pagarla. */
export function explicacionesDeLaLinea(linea: Retencion): string[] {
  const { situacion, impedimento, liberacionFrenada, avisos } = linea;
  const delImpedimento = impedimento && impedimento !== situacion ? [IMPEDIMENTOS[impedimento]] : [];
  const deLaLiberacion = liberacionFrenada
    ? [`${liberacionFrenada.detalle} Hoy se libera ${formatearMonto(liberacionFrenada.seLiberaHoy)}.`]
    : [];
  return [
    ...porQueEstaFrenado(linea),
    ...(situacion ? [SITUACIONES[situacion]] : []),
    ...delImpedimento,
    ...porQueNoLaPaga(linea),
    ...deLaLiberacion,
    ...avisos.map(({ detalle }) => detalle),
  ];
}
