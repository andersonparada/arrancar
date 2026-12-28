import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango, finDeLaSemana, inicioDeLaSemana } from './calendario-de-calculo.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { baseDeLaSemana, pagaSeptimo, type Devengado } from './devengado.js';
import { esDescanso } from './condicion-de-la-fecha.js';
import { acreditadosDeLaSemana } from './dias-acreditados.js';
import { avisosDeLaFalta, segunLaFalta, type SeptimoDeLaSemana } from './falta-injustificada.js';
import { descansoPagadoPorElGoce } from './dias-de-goce.js';
import { aEntero, aTexto, entre, fraccion, menor, restar, esMenor, CERO, type Fraccion } from './fraccion.js';
import { lineaDe, sinLineas, sumarDiasAlTramo, type LineasConDias } from './lineas.js';
import { numeroDeTexto } from './dinero.js';
import { devengadoDeSusSemanas } from './semanas-de-otro-grupo.js';
import type { AvisoDeRecibo } from './salida.js';
import { CuentaDeLoPagado, type SeptimoYaPagado } from './ya-pagado.js';

/**
 * Las semanas de trabajo cuyo último día cae en el período, por su primer día (D22-7). Si la relación termina dentro del
 * período (el último tramo acaba antes que él), también la semana que contiene ese fin, aunque acabe después: no habrá
 * otra planilla que la pague (CT art. 126; D22-5, proporcional a lo acreditado).
 */
export function semanasQueTerminanEnElPeriodo(contexto: ContextoDeCalculo): string[] {
  const { periodo, fechaAncla } = contexto.entrada;
  const semanas: string[] = [];
  let inicio = inicioDeLaSemana(periodo.desde, fechaAncla);
  while (finDeLaSemana(inicio) <= periodo.hasta) {
    if (finDeLaSemana(inicio) >= periodo.desde) semanas.push(inicio);
    inicio = sumarDias(inicio, 7);
  }
  const ultimo = contexto.entrada.tramos[contexto.entrada.tramos.length - 1];
  if (ultimo !== undefined && ultimo.hasta < periodo.hasta) {
    const delFin = inicioDeLaSemana(ultimo.hasta, fechaAncla);
    if (finDeLaSemana(delFin) > periodo.hasta && !semanas.includes(delFin)) semanas.push(delFin);
  }
  return semanas;
}

/** ¿Alguna semana de trabajo que toca el período empieza antes o termina después de él? (aviso `septimo_entre_periodos`). */
export function haySemanaEntrePeriodos(contexto: ContextoDeCalculo): boolean {
  const { periodo, fechaAncla } = contexto.entrada;
  const primera = inicioDeLaSemana(periodo.desde, fechaAncla);
  const ultima = inicioDeLaSemana(periodo.hasta, fechaAncla);
  return primera < periodo.desde || finDeLaSemana(ultima) > periodo.hasta;
}

/**
 * Séptimo = lo devengado en la semana (con los asuetos y el permiso con goce) entre el divisor de la empresa (5 o 6), con
 * tope del promedio por día acreditado (D22-5, P-19, PL-DESC-a): solo lo bajan las faltas y los permisos sin goce. Nada
 * si no hubo trabajo ni permiso.
 */
export function septimoDeLaSemana(
  inicio: string,
  devengado: Devengado,
  contexto: ContextoDeCalculo,
): SeptimoDeLaSemana | null {
  const divisor = contexto.entrada.configuracion.septimoDiasDeLaSemana;
  const semana = acreditadosDeLaSemana({ inicio, devengado, contexto });
  const base = baseDeLaSemana(inicio, devengadoDeSusSemanas(devengado, contexto)) + semana.dinero;
  if (base === 0 || !semana.huboTrabajoOPermiso) return null;
  const porDivisor = entre(fraccion(base), fraccion(divisor));
  const promedio = entre(fraccion(base), semana.dias);
  return {
    base,
    acreditados: semana.dias,
    monto: aEntero(menor(porDivisor, promedio)),
    dias: menor(fraccion(1), entre(semana.dias, fraccion(divisor))),
  };
}

/** ¿Otra planilla aprobada cubrió días hábiles de la semana que caen en este período y que esta no cuenta? */
function otraCubrioDiasDelPeriodo(inicio: string, contexto: ContextoDeCalculo): boolean {
  const { periodo, tramos, condicionesDeOtrasFechas } = contexto.entrada;
  const pagadas = condicionesDeOtrasFechas.filter(({ pagada }) => pagada);
  const delPeriodo = [0, 1, 2, 3, 4, 5, 6]
    .map((dias) => sumarDias(inicio, dias))
    .filter((fecha) => fecha >= periodo.desde && !esDescanso(fecha, contexto));
  return delPeriodo.some(
    (fecha) =>
      !tramos.some((tramo) => estaEnElRango(fecha, tramo)) && pagadas.some((otra) => estaEnElRango(fecha, otra)),
  );
}

/**
 * ¿Se resta lo que otra planilla aprobada pagó del séptimo de la semana? La complementaria, siempre (§24). La ordinaria,
 * solo en la semana que empezó antes de su período y que vuelve a contar entera, como al pasar de un grupo semanal a una
 * quincena que empieza en su último día (PL-RANGO); no si la otra cubrió días hábiles del período, porque esos no los
 * cuenta y restar podría pagar de menos.
 */
function restaLoPagado(inicio: string, contexto: ContextoDeCalculo): boolean {
  const { complementaria, periodo } = contexto.entrada;
  return complementaria || (inicio < periodo.desde && !otraCubrioDiasDelPeriodo(inicio, contexto));
}

/**
 * El séptimo ya pagado de cada semana que esta planilla debe restar: todo lo pagado o, cuando no resta lo de otras, al
 * menos lo que completó una planilla de vacaciones, para no pagarlo dos veces.
 */
function septimoQueSeResta(semanas: readonly string[], contexto: ContextoDeCalculo): Map<string, SeptimoYaPagado> {
  const { septimo, septimoEnVacaciones } = contexto.entrada.yaPagado;
  return new Map(
    semanas.flatMap((inicio) => {
      const pagado = restaLoPagado(inicio, contexto) ? septimo.get(inicio) : septimoEnVacaciones.get(inicio);
      return pagado === undefined ? [] : [[inicio, pagado] as const];
    }),
  );
}

/** Las líneas de séptimo y lo que las faltas sin justificar tienen que decir. */
export interface Septimos extends LineasConDias {
  avisos: AvisoDeRecibo[];
}

/** Lo que la semana necesita para pagar su séptimo. */
interface Semanas {
  contexto: ContextoDeCalculo;
  devengado: Devengado;
  pagado: ReadonlyMap<string, SeptimoYaPagado>;
  cuenta: CuentaDeLoPagado;
  resultado: Septimos;
}

/** Agrega la línea de la semana (la diferencia con lo ya pagado) y los avisos de su falta. */
function pagarLaSemana(inicio: string, { contexto, devengado, pagado, cuenta, resultado }: Semanas): void {
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, finDeLaSemana(inicio));
  if (tramo === undefined || !pagaSeptimo(tramo.condicion)) return;
  // Cada descanso tiene un solo pagador: el que cae en el goce ya lo pagó la planilla de vacaciones.
  if (descansoPagadoPorElGoce(inicio, contexto)) return;
  const completo = septimoDeLaSemana(inicio, devengado, contexto);
  if (completo === null) return;
  const { septimo, fecha } = segunLaFalta({ inicio, devengado, contexto, condicion: tramo.condicion }, completo);
  const yaPagado = pagado.get(inicio);
  const montos = { completo: completo.monto, corresponde: septimo.monto, pagado: yaPagado?.monto ?? 0 };
  resultado.avisos.push(...avisosDeLaFalta({ fecha, ...montos }));
  const { monto } = cuenta.diferencia(inicio, septimo.monto);
  if (monto <= 0) return;
  const { base, acreditados } = septimo;
  const divisor = contexto.entrada.configuracion.septimoDiasDeLaSemana;
  const datos = { monto, origen: 'sistema', base, valor: String(divisor), cantidad: aTexto(acreditados) } as const;
  resultado.lineas.push(lineaDe(contexto.conceptoDeSistema('septimo_dia'), { ...datos, semanaDesde: inicio }));
  const dias = diasQueFaltan(septimo.dias, yaPagado, divisor);
  sumarDiasAlTramo(resultado, tramo, dias);
  resultado.diasPorFecha.set(finDeLaSemana(inicio), dias);
}

/**
 * Una línea de séptimo por cada semana de trabajo que termina en el período y que la persona devengó. Cuando se resta lo
 * que ya pagó una planilla aprobada de esa semana (`restaLoPagado`), la línea es la diferencia y los días que suma
 * (para la bonificación) son los que faltaban; sin diferencia no hay línea (§24).
 */
export function calcularSeptimo(contexto: ContextoDeCalculo, devengado: Devengado): Septimos {
  const resultado: Septimos = { ...sinLineas(), avisos: [] };
  const semanas = semanasQueTerminanEnElPeriodo(contexto);
  const pagado = septimoQueSeResta(semanas, contexto);
  const cuenta = new CuentaDeLoPagado(new Map([...pagado].map(([semana, { monto }]) => [semana, monto])));
  for (const inicio of semanas) pagarLaSemana(inicio, { contexto, devengado, pagado, cuenta, resultado });
  return resultado;
}

/** Los días de séptimo que faltaban: los de la semana completa menos los que ya pagó la planilla aprobada. */
function diasQueFaltan(dias: Fraccion, yaPagado: SeptimoYaPagado | undefined, divisor: number): Fraccion {
  if (yaPagado === undefined) return dias;
  const pagados = menor(fraccion(1), entre(numeroDeTexto(yaPagado.laborados), fraccion(divisor)));
  return esMenor(pagados, dias) ? restar(dias, pagados) : CERO;
}
