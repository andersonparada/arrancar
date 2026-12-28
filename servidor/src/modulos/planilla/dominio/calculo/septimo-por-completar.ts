import { calcularComplementos } from './complementos.js';
import { finDeLaSemana, estaEnElRango, inicioDeLaSemana } from './calendario-de-calculo.js';
import { crearContexto } from './contexto.js';
import { numeroDeTexto } from './dinero.js';
import type { EntradaDeCalculo } from './entrada.js';
import { aTexto, entre, fraccion, mayor, menor, restar, CERO, type Fraccion } from './fraccion.js';
import { valuarNovedades } from './lineas-de-novedades.js';
import type { LineaCalculada } from './salida.js';
import { calcularSeptimo } from './septimo.js';

/** Lo que falta del séptimo de una semana que una ordinaria aprobada pagó sin saber de un goce. */
export interface SeptimoPorCompletar {
  semanaDesde: string;
  /** La línea por la diferencia; su cantidad son los días acreditados que faltaban. */
  linea: LineaCalculada;
  /** La parte del día de descanso que faltaba: la que paga bonificación. */
  dias: Fraccion;
}

/** Los días acreditados y de descanso que agrega la diferencia a lo que ya se había pagado. */
function loQueFaltaba(linea: LineaCalculada, entrada: EntradaDeCalculo, semana: string) {
  const divisor = fraccion(entrada.configuracion.septimoDiasDeLaSemana);
  const total = numeroDeTexto(linea.cantidad ?? '0');
  const pagado = numeroDeTexto(entrada.yaPagado.septimo.get(semana)?.laborados ?? '0');
  const enDias = (acreditados: Fraccion) => menor(fraccion(1), entre(acreditados, divisor));
  return {
    cantidad: aTexto(mayor(restar(total, pagado), CERO)),
    dias: mayor(restar(enDias(total), enDias(pagado)), CERO),
  };
}

/**
 * El séptimo de las semanas de `fechas` que terminan en el período, menos todo lo ya pagado de ellas, con el mismo motor
 * de la planilla (CT art. 126). La entrada es la de una complementaria de ese período, sin novedades por pagar: solo las
 * que ya tomaron otras planillas y los goces.
 */
export function septimosPorCompletar(entrada: EntradaDeCalculo, fechas: readonly string[]): SeptimoPorCompletar[] {
  const contexto = crearContexto(entrada);
  const valuadas = valuarNovedades([...entrada.novedadesPrevias, ...entrada.yaPagado.novedades], contexto);
  const devengado = { valuadas, complementos: calcularComplementos(contexto).porFecha };
  const semanas = new Set(fechas.map((fecha) => inicioDeLaSemana(fecha, entrada.fechaAncla)));
  return calcularSeptimo(contexto, devengado).lineas.flatMap((linea) => {
    const semanaDesde = linea.semanaDesde!;
    if (!semanas.has(semanaDesde) || !estaEnElRango(finDeLaSemana(semanaDesde), entrada.periodo)) return [];
    const { cantidad, dias } = loQueFaltaba(linea, entrada, semanaDesde);
    return [{ semanaDesde, dias, linea: { ...linea, cantidad } }];
  });
}
