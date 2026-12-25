import { despuesDeArmar } from './momento-de-la-apertura.js';
import {
  fechaDelPlan,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PartidaPlanificada,
  type PlanDeHecho,
} from './plan-de-hecho.js';

/**
 * El plan que se contabiliza con respecto al inicio: lo de antes del inicio no lleva partida, salvo una partida registrada
 * tarde (el evento ocurrió después de armar la apertura), que va con fecha = inicio. Una cancelación sigue siempre: solo
 * deshace la partida vigente del origen (la registrada tarde), nunca con fecha anterior a la de esa partida; si no hay
 * partida vigente, quien la procesa la deja `anterior_al_inicio`. `null` si queda `anterior_al_inicio`.
 */
export function planDesdeElInicio(
  plan: PlanDeHecho,
  contexto: ContextoDeReglas,
  evento: EventoParaRegla,
): PlanDeHecho | null {
  if (plan.tipo === 'partidas' || plan.tipo === 'en_espera') return variasDesdeElInicio(plan, contexto, evento);
  if (quedaComoViene(plan, contexto)) return plan;
  if (plan.tipo === 'partida' || plan.tipo === 'sin_regla') return unaDesdeElInicio(plan, contexto, evento);
  if (plan.tipo !== 'correccion') return null;
  const nueva = partidaDesdeElInicio({ tipo: 'partida', partida: plan.partida }, contexto, evento);
  if (nueva) return { ...plan, partida: nueva.partida };
  return { tipo: 'cancelacion', cancelacion: plan.cancelacion };
}

/** Las cancelaciones, lo que ya es del inicio en adelante y lo que decide su propia fecha. */
const quedaComoViene = (plan: PlanDeHecho, { fechaDeInicio }: ContextoDeReglas): boolean =>
  plan.tipo === 'cancelacion' ||
  fechaDelPlan(plan) >= fechaDeInicio ||
  (plan.tipo === 'partida' && decideSuFecha(plan.partida));

const decideSuFecha = ({ segunElOrigen, inversaDe }: PartidaPlanificada): boolean =>
  !!segunElOrigen?.decideLaFecha || !!inversaDe?.decideLaFecha;

/** La partida o el movimiento sin regla: solo lo registrado tarde se queda, con la fecha de inicio. */
function unaDesdeElInicio(
  plan: Extract<PlanDeHecho, { tipo: 'partida' | 'sin_regla' }>,
  contexto: ContextoDeReglas,
  evento: EventoParaRegla,
): PlanDeHecho | null {
  if (plan.tipo === 'partida') return partidaDesdeElInicio(plan, contexto, evento);
  return despuesDeArmar(evento, contexto) ? { ...plan, fechaDelHecho: contexto.fechaDeInicio } : null;
}

type PlanDePartida = Extract<PlanDeHecho, { tipo: 'partida' }>;

function partidaDesdeElInicio(
  plan: PlanDePartida,
  contexto: ContextoDeReglas,
  evento: EventoParaRegla,
): PlanDePartida | null {
  if (!despuesDeArmar(evento, contexto)) return null;
  const lineas = plan.partida.lineasSiLlegaTarde ?? plan.partida.lineas;
  return { tipo: 'partida', partida: { ...plan.partida, lineas, fechaDelHecho: contexto.fechaDeInicio } };
}

type PlanDeVarias = Extract<PlanDeHecho, { tipo: 'partidas' | 'en_espera' }>;

function variasDesdeElInicio(
  plan: PlanDeVarias,
  contexto: ContextoDeReglas,
  evento: EventoParaRegla,
): PlanDeHecho | null {
  const quedan = partidasDesdeElInicio(plan.partidas, contexto, evento);
  return quedan.length > 0 ? { ...plan, partidas: quedan } : null;
}

/** Cada partida por separado: las de antes del inicio se caen o pasan a la fecha de inicio. */
function partidasDesdeElInicio(
  partidas: readonly PartidaPlanificada[],
  contexto: ContextoDeReglas,
  evento: EventoParaRegla,
): PartidaPlanificada[] {
  return partidas.flatMap((partida) => {
    // Las de la puente de compras de activos deciden su fecha por dónde quedó la compra (CT-ORI-g).
    if (decideSuFecha(partida)) return [partida];
    if (partida.fechaDelHecho >= contexto.fechaDeInicio) return [partida];
    return partidaDesdeElInicio({ tipo: 'partida', partida }, contexto, evento)?.partida ?? [];
  });
}
