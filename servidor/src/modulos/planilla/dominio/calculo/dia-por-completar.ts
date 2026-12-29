import { cobraPorCalendario } from '../datos-de-puesto.js';
import type { DiaPorCompletar } from './complementos-de-la-fecha.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { diasPorFecha, type DiaDeLaFecha } from './dias-por-fecha.js';
import { deCentavosEnteros } from './dinero.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { CERO, aEnteroHaciaAbajo, por, type Fraccion } from './fraccion.js';
import { parteDiariaDeLaCondicion } from './parte-diaria-de-la-condicion.js';
import { proporcionDeLaJornada } from './jornada-parcial.js';
import { totalParaElMinimo } from './salario-por-jornada.js';
import { salarioDiario } from './tarifas.js';
import { valuarNovedad, type NovedadValuada } from './valuacion.js';

const CLASES_DE_TRABAJO = new Set(['dias', 'horas_ordinarias', 'unidades']);

/** Los días, horas ordinarias y tareas pagados como salario ordinario: lo que un complemento puede completar. */
function trabajoOrdinario(novedades: readonly NovedadDeCalculo[], contexto: ContextoDeCalculo): NovedadValuada[] {
  return novedades
    .filter(({ clase }) => CLASES_DE_TRABAJO.has(clase))
    .flatMap((novedad) => valuarNovedad(novedad, contexto) ?? [])
    .filter(({ concepto }) => concepto.naturaleza === 'salario_ordinario');
}

const sinParte = (novedad: NovedadDeCalculo): boolean =>
  novedad.clase === 'unidades' && Boolean(novedad.parteDelDia) && Number(novedad.parteDelDia) === 0;

const esDeLabor = (novedad: NovedadDeCalculo): boolean =>
  novedad.clase === 'horas_ordinarias' ||
  [novedad.precio, novedad.parteDelDia, novedad.parteGarantizada].some((dato) => Boolean(dato));

/** El mayor de los mínimos de las labores de la fecha; `null` si ninguno se sabe. */
export function minimoDeLaFecha(novedades: readonly NovedadDeCalculo[]): number | null {
  const sabidos = novedades.flatMap(({ minimoDiario }) => (typeof minimoDiario === 'number' ? [minimoDiario] : []));
  return sabidos.length === 0 ? null : Math.max(...sabidos);
}

function cifrasDe(tramo: TramoDeCalculo, propias: NovedadDeCalculo[], contexto: ContextoDeCalculo) {
  const minimo = minimoDeLaFecha(propias);
  return {
    minimo: minimo === null ? null : por(deCentavosEnteros(minimo), proporcionDeLaJornada(tramo.condicion)),
    jornal: salarioDiario(tramo.condicion, contexto.convencion),
  };
}

/** El día de una fecha con sus novedades de cualquier planilla y la parte de él que la condición ya paga o pagó. */
interface Propias {
  propias: NovedadDeCalculo[];
  dia: DiaDeLaFecha;
  pagadaPorLaCondicion: Fraccion;
}

/**
 * La complementaria no paga la condición: de un día del período que ninguna planilla había contado, la condición no
 * pagó nada; de los demás, lo que cuente la planilla que los tomó.
 */
function diasQuePagaLaCondicion(contexto: ContextoDeCalculo): (fecha: string, dia: DiaDeLaFecha) => Fraccion {
  const { complementaria, periodo, yaPagado, tramos } = contexto.entrada;
  if (!complementaria) return (_fecha, dia) => dia.cuenta;
  const antes = diasPorFecha(yaPagado.novedades, tramos);
  return (fecha, dia) => (fecha < periodo.desde ? dia.cuenta : (antes.get(fecha)?.cuenta ?? CERO));
}

/** Lo que la condición ya le paga a un día: el dinero y, de la especie de alimentos, lo que cuenta para el mínimo. */
function conLaCondicion(
  { tramo, fecha, dinero }: { tramo: TramoDeCalculo; fecha: string; dinero: number },
  { parte, contexto }: { parte: Fraccion; contexto: ContextoDeCalculo },
): Pick<DiaPorCompletar, 'ganado' | 'aparte'> {
  const diaria = parteDiariaDeLaCondicion({ tramo, fecha }, contexto);
  const delDia = (monto: Fraccion) => aEnteroHaciaAbajo(por(monto, parte));
  const otros = delDia(diaria.otros);
  const enDinero = dinero + delDia(diaria.salario) + otros;
  const agricola = tramo.condicion.actividad === 'agricola';
  const total = totalParaElMinimo({ dinero: enDinero, especie: delDia(diaria.especie) }, agricola);
  return { ganado: total, aparte: otros + total - enDinero };
}

function diaDe({ propias, dia, pagadaPorLaCondicion }: Propias, contexto: ContextoDeCalculo): DiaPorCompletar | null {
  const fecha = propias[0]?.fecha ?? '';
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
  if (tramo === undefined || cobraPorCalendario(tramo.condicion.tipoDePago)) return null;
  const ordinario = trabajoOrdinario(propias, contexto);
  if (ordinario.length === 0) return null;
  const suma = (lista: NovedadValuada[]) => lista.reduce((total, { monto }) => total + monto, 0);
  const { ganado, aparte } = conLaCondicion(
    { tramo, fecha, dinero: suma(ordinario) },
    { parte: pagadaPorLaCondicion, contexto },
  );
  return {
    ganado,
    aparte: suma(ordinario.filter(({ novedad }) => sinParte(novedad))) + aparte,
    ...dia,
    ...cifrasDe(tramo, propias, contexto),
    conTareasUHoras: propias.some((novedad) => novedad.clase !== 'dias' && !sinParte(novedad)),
    conLabor: propias.some(esDeLabor),
  };
}

/** Cada fecha con trabajo de quien no cobra sueldo, con sus novedades de cualquier planilla. */
export function diasPorCompletar(
  novedades: readonly NovedadDeCalculo[],
  contexto: ContextoDeCalculo,
): Map<string, DiaPorCompletar> {
  const trabajo = novedades.filter(({ clase }) => CLASES_DE_TRABAJO.has(clase));
  const porCompletar = new Map<string, DiaPorCompletar>();
  const pagaLaCondicion = diasQuePagaLaCondicion(contexto);
  for (const [fecha, dia] of diasPorFecha(trabajo, contexto.entrada.tramos)) {
    const propias = trabajo.filter((novedad) => novedad.fecha === fecha);
    const completo = diaDe({ propias, dia, pagadaPorLaCondicion: pagaLaCondicion(fecha, dia) }, contexto);
    if (completo !== null) porCompletar.set(fecha, completo);
  }
  return porCompletar;
}
