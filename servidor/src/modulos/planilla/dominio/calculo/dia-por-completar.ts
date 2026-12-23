import type { DiaPorCompletar } from './complementos-de-la-fecha.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { diasPorFecha, type DiaDeLaFecha } from './dias-por-fecha.js';
import { deCentavosEnteros } from './dinero.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { por } from './fraccion.js';
import { proporcionDeLaJornada } from './jornada-parcial.js';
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

function diaDe(
  { propias, dia }: { propias: NovedadDeCalculo[]; dia: DiaDeLaFecha },
  contexto: ContextoDeCalculo,
): DiaPorCompletar | null {
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, propias[0]?.fecha ?? '');
  if (tramo === undefined || tramo.condicion.tipoDePago === 'sueldo') return null;
  const ordinario = trabajoOrdinario(propias, contexto);
  if (ordinario.length === 0) return null;
  const suma = (lista: NovedadValuada[]) => lista.reduce((total, { monto }) => total + monto, 0);
  return {
    ganado: suma(ordinario),
    aparte: suma(ordinario.filter(({ novedad }) => sinParte(novedad))),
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
  for (const [fecha, dia] of diasPorFecha(trabajo, contexto.entrada.tramos)) {
    const propias = trabajo.filter((novedad) => novedad.fecha === fecha);
    const completo = diaDe({ propias, dia }, contexto);
    if (completo !== null) porCompletar.set(fecha, completo);
  }
  return porCompletar;
}
