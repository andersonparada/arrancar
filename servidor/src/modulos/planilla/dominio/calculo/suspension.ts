import { escalonQueCorresponde } from '../escala-de-suspension.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { numeroDeTexto, porcentajeDeTexto } from './dinero.js';
import type { ConceptoDeCalculo, NovedadDeCalculo } from './entrada.js';
import { aEntero, aTexto, fraccion, menor, por, restar, sumar, type Fraccion } from './fraccion.js';
import { lineaDe } from './lineas.js';
import { novedadesPagables } from './lineas-de-novedades.js';
import type { LineaCalculada } from './salida.js';
import { salarioDiario } from './tarifas.js';

/** Los días de suspensión que el patrono cubre por mes de la escala (CT art. 67). */
const DIAS_POR_MES_CUBIERTO = 30;

const esSuspensionSinCobertura = (novedad: NovedadDeCalculo): boolean =>
  novedad.motivoDeAusencia === 'suspension_sin_cobertura_igss';

/** Las novedades de suspensión sin cobertura del IGSS que caen en el período, por fecha. */
export function suspensionesSinCobertura(contexto: ContextoDeCalculo): NovedadDeCalculo[] {
  return novedadesPagables(contexto)
    .filter(esSuspensionSinCobertura)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

interface PagoDeSuspension {
  linea: LineaCalculada;
  dias: Fraccion;
}

/** El pago de una novedad, o `null` si la escala aún no cubre la antigüedad, no queda cobertura o no hay salario. */
function pagoDeLaNovedad(
  datos: { novedad: NovedadDeCalculo; concepto: ConceptoDeCalculo; cubiertos: Fraccion; inicio: string },
  contexto: ContextoDeCalculo,
): PagoDeSuspension | null {
  const { novedad, concepto, cubiertos, inicio } = datos;
  const antiguedad = { desde: contexto.entrada.trabajador.antiguedadDesde, hasta: inicio };
  const escalon = escalonQueCorresponde(contexto.entrada.suspension.escala, antiguedad);
  const tramo = tramoDeLaFecha(contexto.entrada.tramos, novedad.fecha);
  const diario = tramo === undefined ? null : salarioDiario(tramo.condicion, contexto.convencion);
  if (escalon === null || diario === null) return null;
  const tope = fraccion(escalon.mesesCubiertos * DIAS_POR_MES_CUBIERTO);
  const restan = restar(tope, menor(tope, cubiertos));
  const dias = menor(numeroDeTexto(novedad.cantidad ?? '0'), restan);
  const monto = aEntero(por(por(diario, dias), porcentajeDeTexto(escalon.porcentaje)));
  const cantidad = aTexto(dias);
  const valor = escalon.porcentaje;
  return { linea: lineaDe(concepto, { monto, origen: 'sistema', cantidad, valor, novedadId: novedad.id }), dias };
}

/**
 * La suspensión de quien no está cubierto por el IGSS (C11, CT art. 67): el patrono paga el porcentaje de la escala sobre
 * el salario diario, por los días y hasta los meses que cubre el escalón de su antigüedad (restando lo que planillas
 * anteriores ya cubrieron de la misma suspensión). Es la línea de sistema `pago_por_suspension_sin_igss`.
 */
export function calcularSuspensionSinIgss(contexto: ContextoDeCalculo): LineaCalculada[] {
  const novedades = suspensionesSinCobertura(contexto);
  if (novedades.length === 0) return [];
  const concepto = contexto.conceptoDeSistema('pago_por_suspension_sin_igss');
  let cubiertos = numeroDeTexto(contexto.entrada.suspension.diasYaCubiertos);
  const lineas: LineaCalculada[] = [];
  // La escala se mide al día en que empieza la suspensión, no al de cada novedad.
  const inicio = contexto.entrada.suspension.inicioDeLaSuspension ?? novedades[0]!.fecha;
  for (const novedad of novedades) {
    const pago = pagoDeLaNovedad({ novedad, concepto, cubiertos, inicio }, contexto);
    if (pago === null) continue;
    cubiertos = sumar(cubiertos, pago.dias);
    lineas.push(pago.linea);
  }
  return lineas;
}
