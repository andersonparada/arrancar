import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango, finDeLaSemana, inicioDeLaSemana } from './calendario-de-calculo.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { diasLaboradosDeJornalero } from './dias-por-fecha.js';
import type { CondicionDeCalculo } from './entrada.js';
import { aEntero, aTexto, entre, fraccion, menor, restar, esMenor, CERO, type Fraccion } from './fraccion.js';
import { lineaDe, sinLineas, sumarDiasAlTramo, type LineasConDias } from './lineas.js';
import { numeroDeTexto } from './dinero.js';
import { CuentaDeLoPagado, type SeptimoYaPagado } from './ya-pagado.js';
import type { NovedadValuada } from './valuacion.js';

/** El séptimo día es del jornalero (jornal, destajo y mixto); el sueldo, sea cual sea su unidad, ya incluye el descanso (CT art. 129; D22-4). */
export const pagaSeptimo = (condicion: CondicionDeCalculo): boolean => condicion.tipoDePago !== 'sueldo';

/** El asueto se agrega al jornalero y al sueldo semanal; el de mes o quincena ya lo incluye (§3.9; D22-4, D22-6). */
export const pagaAsueto = (condicion: CondicionDeCalculo): boolean =>
  pagaSeptimo(condicion) || condicion.unidadDelSalario === 'semana';

/**
 * Las semanas de trabajo cuyo último día cae en el período, por su primer día (D22-7). Si la relación termina dentro del
 * período (el último tramo acaba antes que él), también la semana que contiene ese fin, aunque acabe después: no habrá
 * otra planilla que la pague (CT art. 126; D22-5, proporcional a lo laborado).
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

const ES_SALARIO = new Set(['salario_ordinario', 'salario_extraordinario']);

/** Lo devengado en la semana como salario ordinario y extraordinario por días, tareas y horas (D22-5). */
export function devengadoDeLaSemana(inicio: string, valuadas: readonly NovedadValuada[]): NovedadValuada[] {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  return valuadas.filter(
    ({ novedad, concepto }) =>
      novedad.clase !== 'monto' && ES_SALARIO.has(concepto.naturaleza) && estaEnElRango(novedad.fecha, semana),
  );
}

/** Lo devengado con lo que las novedades dicen y los complementos de cada fecha, que el séptimo y el asueto incluyen. */
export interface Devengado {
  valuadas: readonly NovedadValuada[];
  complementos: ReadonlyMap<string, number>;
}

/** La suma de la semana: lo de sus novedades más los complementos de sus fechas. */
export function baseDeLaSemana(inicio: string, { valuadas, complementos }: Devengado): number {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const propios = devengadoDeLaSemana(inicio, valuadas).reduce((suma, { monto }) => suma + monto, 0);
  return [...complementos]
    .filter(([fecha]) => estaEnElRango(fecha, semana))
    .reduce((suma, [, monto]) => suma + monto, propios);
}

/**
 * Séptimo = lo devengado en la semana entre el divisor de la empresa (5 o 6), con tope del promedio diario de la semana
 * y proporcional a lo laborado (D22-5, P-19). Nada si no se devengó nada.
 */
function septimoDeLaSemana(inicio: string, devengado: Devengado, contexto: ContextoDeCalculo) {
  const divisor = contexto.entrada.configuracion.septimoDiasDeLaSemana;
  const delaSemana = devengadoDeLaSemana(inicio, devengado.valuadas);
  const base = baseDeLaSemana(inicio, devengado);
  const laborados = diasLaboradosDeJornalero(
    delaSemana.map(({ novedad }) => novedad),
    contexto.entrada.tramos,
  );
  if (base === 0 || laborados.num === 0n) return null;
  const porDivisor = entre(fraccion(base), fraccion(divisor));
  const promedio = entre(fraccion(base), laborados);
  return {
    base,
    laborados,
    monto: aEntero(menor(porDivisor, promedio)),
    dias: menor(fraccion(1), entre(laborados, fraccion(divisor))),
  };
}

/**
 * Una línea de séptimo por cada semana de trabajo que termina en el período y que la persona devengó. En una
 * complementaria la línea es la diferencia contra lo que ya pagó la planilla aprobada de esa semana, y los días que suma
 * (para la bonificación) son los que faltaban; sin diferencia no hay línea (§24).
 */
export function calcularSeptimo(contexto: ContextoDeCalculo, devengado: Devengado): LineasConDias {
  const resultado = sinLineas();
  const divisor = contexto.entrada.configuracion.septimoDiasDeLaSemana;
  const pagado = contexto.entrada.yaPagado.septimo;
  const cuenta = new CuentaDeLoPagado(new Map([...pagado].map(([semana, { monto }]) => [semana, monto])));
  for (const inicio of semanasQueTerminanEnElPeriodo(contexto)) {
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, finDeLaSemana(inicio));
    if (tramo === undefined || !pagaSeptimo(tramo.condicion)) continue;
    const septimo = septimoDeLaSemana(inicio, devengado, contexto);
    if (septimo === null) continue;
    const { base, laborados } = septimo;
    const { monto } = cuenta.diferencia(inicio, septimo.monto);
    if (monto <= 0) continue;
    const datos = { monto, origen: 'sistema', base, valor: String(divisor), cantidad: aTexto(laborados) } as const;
    resultado.lineas.push(lineaDe(contexto.conceptoDeSistema('septimo_dia'), { ...datos, semanaDesde: inicio }));
    sumarDiasAlTramo(resultado, tramo, diasQueFaltan(septimo.dias, pagado.get(inicio), divisor));
  }
  return resultado;
}

/** Los días de séptimo que faltaban: los de la semana completa menos los que ya pagó la planilla aprobada. */
function diasQueFaltan(dias: Fraccion, yaPagado: SeptimoYaPagado | undefined, divisor: number): Fraccion {
  if (yaPagado === undefined) return dias;
  const pagados = menor(fraccion(1), entre(numeroDeTexto(yaPagado.laborados), fraccion(divisor)));
  return esMenor(pagados, dias) ? restar(dias, pagados) : CERO;
}
