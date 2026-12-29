/**
 * La bonificación incentivo va una sola vez por fecha (BONI-1, dictamen del contador; Decreto 37-2001): el asueto que cae
 * en el descanso, o lo común anotado encima de un asueto o descanso, no dan dos; quien solo trabajó su asueto o descanso
 * con recargo y no cobra ese día por otro lado recibe una.
 */
import { cobraPorCalendario } from '../datos-de-puesto.js';
import { CLASE_EN_DESCANSO } from '../datos-de-novedad.js';
import { finDeLaSemana, inicioDeLaSemana } from './calendario-de-calculo.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { diasPorFecha } from './dias-por-fecha.js';
import { numeroDeTexto } from './dinero.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { CERO, entre, fraccion, mayor, menor, restar, sumaDe, sumar, type Fraccion } from './fraccion.js';
import type { LineasConDias } from './lineas.js';
import { novedadesPagables } from './lineas-de-novedades.js';
import { horasDeLaJornada } from './tarifas.js';

const UN_DIA = fraccion(1);

/** Lo que se cuenta de cada fecha: lo anotado como común y lo trabajado con recargo. */
interface LoDeLasFechas {
  comun: ReadonlyMap<string, Fraccion>;
  recargo: ReadonlyMap<string, Fraccion>;
}

/** La parte de la jornada que se trabajó con recargo en cada fecha. */
function recargoPorFecha(
  novedades: readonly NovedadDeCalculo[],
  { entrada }: ContextoDeCalculo,
): Map<string, Fraccion> {
  const porFecha = new Map<string, Fraccion>();
  for (const novedad of novedades.filter(({ clase }) => clase === CLASE_EN_DESCANSO)) {
    const tramo = tramoDeLaFecha(entrada.tramos, novedad.fecha);
    if (tramo === undefined || cobraPorCalendario(tramo.condicion.tipoDePago)) continue;
    const parte = entre(numeroDeTexto(novedad.cantidad ?? '0'), horasDeLaJornada(tramo.condicion));
    porFecha.set(novedad.fecha, menor(UN_DIA, sumar(porFecha.get(novedad.fecha) ?? CERO, parte)));
  }
  return porFecha;
}

/** Lo común por fecha (lo de «descansó otro día» es de un día corriente) y lo trabajado con recargo. */
function loDe(novedades: readonly NovedadDeCalculo[], contexto: ContextoDeCalculo): LoDeLasFechas {
  const dias = diasPorFecha(
    novedades.filter((novedad) => !novedad.descansoMovidoA),
    contexto.entrada.tramos,
  );
  const comun = new Map([...dias].map(([fecha, { cuenta }]) => [fecha, cuenta]));
  return { comun, recargo: recargoPorFecha(novedades, contexto) };
}

/** Lo que las planillas aprobadas ya contaron de esa fecha como asueto y como séptimo de su semana. */
function otorgadoYaPagado(fecha: string, { entrada }: ContextoDeCalculo): Fraccion {
  const { asuetos, yaPagado, fechaAncla, configuracion } = entrada;
  const semana = inicioDeLaSemana(fecha, fechaAncla);
  const asueto = asuetos.find((candidato) => candidato.fecha === fecha);
  const pagado = yaPagado.asuetoPorFecha.has(fecha) || yaPagado.asueto.has(semana);
  const porAsueto = asueto && pagado ? fraccion(1, asueto.medioDia ? 2 : 1) : CERO;
  const septimo = yaPagado.septimo.get(semana) ?? yaPagado.septimoEnVacaciones.get(semana);
  if (fecha !== finDeLaSemana(semana) || septimo === undefined) return porAsueto;
  const divisor = fraccion(configuracion.septimoDiasDeLaSemana);
  return sumar(porAsueto, menor(UN_DIA, entre(numeroDeTexto(septimo.laborados), divisor)));
}

/** Los días que paga la bonificación en una fecha: lo común con lo otorgado sin pasar de uno, o el recargo si es más. */
const diasDeLaFecha = (comun: Fraccion, otorgado: Fraccion, recargo: Fraccion): Fraccion =>
  mayor(mayor(comun, menor(UN_DIA, sumar(comun, otorgado))), recargo);

/** Lo que hay que sumar (o quitar) a los días del tramo por esa fecha. */
function correccionDeLaFecha(
  fecha: string,
  { antes, todo, aqui }: { antes: LoDeLasFechas; todo: LoDeLasFechas; aqui: Fraccion },
  contexto: ContextoDeCalculo,
): Fraccion {
  const pagado = otorgadoYaPagado(fecha, contexto);
  const comunAntes = antes.comun.get(fecha) ?? CERO;
  const comun = todo.comun.get(fecha) ?? CERO;
  const corresponde = restar(
    diasDeLaFecha(comun, sumar(pagado, aqui), todo.recargo.get(fecha) ?? CERO),
    diasDeLaFecha(comunAntes, pagado, antes.recargo.get(fecha) ?? CERO),
  );
  // Los días nuevos anotados y los otorgados ya vienen sumados en el tramo.
  return restar(corresponde, sumar(restar(comun, comunAntes), aqui));
}

/**
 * Corrige los días pagados de cada tramo (los que paga la bonificación) para que ninguna fecha cuente dos veces, ni
 * dentro de esta planilla ni sumada con lo que ya contaron las aprobadas: lo que cuenta toda la fecha menos lo de ellas.
 */
export function unaBonificacionPorFecha(
  contexto: ContextoDeCalculo,
  { diasPagados, otorgados }: { diasPagados: Map<TramoDeCalculo, Fraccion>; otorgados: readonly LineasConDias[] },
): void {
  const { yaPagado, tramos } = contexto.entrada;
  const propias = novedadesPagables(contexto);
  const antes = loDe(yaPagado.novedades, contexto);
  const todo = loDe([...yaPagado.novedades, ...propias], contexto);
  const otorgadas = otorgados.flatMap((o) => [...o.diasPorFecha.keys()]);
  for (const fecha of new Set([...propias.map((novedad) => novedad.fecha), ...otorgadas])) {
    const tramo = tramoDeLaFecha(tramos, fecha);
    if (tramo === undefined || cobraPorCalendario(tramo.condicion.tipoDePago)) continue;
    const aqui = sumaDe(otorgados.map((o) => o.diasPorFecha.get(fecha) ?? CERO));
    const correccion = correccionDeLaFecha(fecha, { antes, todo, aqui }, contexto);
    diasPagados.set(tramo, sumar(diasPagados.get(tramo) ?? CERO, correccion));
  }
}
