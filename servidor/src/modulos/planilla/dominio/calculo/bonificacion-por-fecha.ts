/**
 * La bonificación incentivo va una sola vez por fecha (BONI-1, dictamen del contador; Decreto 37-2001): el asueto que cae
 * en el descanso, o lo común anotado encima de un asueto o descanso, no dan dos; quien solo trabajó su asueto o descanso
 * con recargo y no cobra ese día por otro lado recibe una.
 */
import { CLASE_EN_DESCANSO } from '../datos-de-novedad.js';
import { finDeLaSemana, inicioDeLaSemana } from './calendario-de-calculo.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { diasPorFecha } from './dias-por-fecha.js';
import { numeroDeTexto } from './dinero.js';
import type { TramoDeCalculo } from './entrada.js';
import { CERO, entre, esMenor, fraccion, menor, restar, sumaDe, sumar, type Fraccion } from './fraccion.js';
import type { LineasConDias } from './lineas.js';
import { novedadesPagables } from './lineas-de-novedades.js';
import { horasDeLaJornada } from './tarifas.js';

const UN_DIA = fraccion(1);

/** Lo que pasa de `tope`, o cero. */
const loQuePasa = (valor: Fraccion, tope: Fraccion): Fraccion => (esMenor(tope, valor) ? restar(valor, tope) : CERO);

/** Lo anotado como día común por fecha, también lo ya pagado; lo de «descansó otro día» es de un día corriente. */
function comunPorFecha({ entrada }: ContextoDeCalculo) {
  const comunes = [...entrada.yaPagado.novedades, ...entrada.novedades].filter(
    (novedad) => (novedad.clase === 'dias' || novedad.clase === 'unidades') && !novedad.descansoMovidoA,
  );
  return diasPorFecha(comunes, entrada.tramos);
}

/** La parte de la jornada que se trabajó con recargo en cada fecha de esta planilla. */
function recargoPorFecha(contexto: ContextoDeCalculo): Map<string, Fraccion> {
  const porFecha = new Map<string, Fraccion>();
  for (const novedad of novedadesPagables(contexto).filter(({ clase }) => clase === CLASE_EN_DESCANSO)) {
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, novedad.fecha);
    if (tramo === undefined || tramo.condicion.tipoDePago === 'sueldo') continue;
    const parte = entre(numeroDeTexto(novedad.cantidad ?? '0'), horasDeLaJornada(tramo.condicion));
    porFecha.set(novedad.fecha, menor(UN_DIA, sumar(porFecha.get(novedad.fecha) ?? CERO, parte)));
  }
  return porFecha;
}

/** Lo que una planilla aprobada ya contó de esa fecha como asueto o como séptimo de su semana. */
function yaContado(fecha: string, { entrada }: ContextoDeCalculo): Fraccion {
  const semana = inicioDeLaSemana(fecha, entrada.fechaAncla);
  if (entrada.asuetos.some((asueto) => asueto.fecha === fecha) && entrada.yaPagado.asueto.has(semana)) return UN_DIA;
  const septimo = fecha === finDeLaSemana(semana) ? entrada.yaPagado.septimo.get(semana) : undefined;
  if (septimo === undefined) return CERO;
  const divisor = fraccion(entrada.configuracion.septimoDiasDeLaSemana);
  return menor(UN_DIA, entre(numeroDeTexto(septimo.laborados), divisor));
}

/** Corrige los días pagados de cada tramo (los que paga la bonificación) para que ninguna fecha cuente dos veces. */
export function unaBonificacionPorFecha(
  contexto: ContextoDeCalculo,
  { diasPagados, otorgados }: { diasPagados: Map<TramoDeCalculo, Fraccion>; otorgados: readonly LineasConDias[] },
): void {
  const comunes = comunPorFecha(contexto);
  const recargos = recargoPorFecha(contexto);
  const fechas = new Set([...recargos.keys(), ...otorgados.flatMap((o) => [...o.diasPorFecha.keys()])]);
  for (const fecha of fechas) {
    const tramo = tramoDeLaFecha(contexto.entrada.tramos, fecha);
    if (tramo === undefined) continue;
    const otorgado = sumaDe(otorgados.map((o) => o.diasPorFecha.get(fecha) ?? CERO));
    const comun = comunes.get(fecha)?.cuenta ?? CERO;
    const sobra = menor(otorgado, loQuePasa(sumar(comun, otorgado), UN_DIA));
    const contado = sumaDe([comun, restar(otorgado, sobra), yaContado(fecha, contexto)]);
    const falta = loQuePasa(recargos.get(fecha) ?? CERO, contado);
    const antes = diasPagados.get(tramo) ?? CERO;
    diasPagados.set(tramo, restar(sumar(antes, falta), sobra));
  }
}
