import type { ContextoDeCalculo } from './contexto.js';
import { centavosDeTexto, numeroDeTexto } from './dinero.js';
import type { TramoDeCalculo } from './entrada.js';
import { aEntero, aTexto, entre, fraccion, menor, por, sumaDe, type Fraccion } from './fraccion.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

/** Los días del mes con que se divide la bonificación: valor diario = mensual ÷ 30 (D22-2); en un mes más corto, ÷ sus días. */
const DIAS_DE_LA_BONIFICACION = 30;
/** Horas semanales de la jornada diurna: contra ellas se prorratea la jornada parcial (P-20). */
const HORAS_SEMANALES_DE_REFERENCIA = 44;

/** Lo que queda por pagar de un monto mensual tras lo aplicado en otras planillas del mismo mes (no baja de cero). */
export function restoDelMes(mensual: number, aplicado: number): number {
  return Math.max(0, mensual - aplicado);
}

/** Con jornada parcial, la bonificación es completa o proporcional a las horas según la empresa (P-20). */
function factorDeLaJornada(tramo: TramoDeCalculo, contexto: ContextoDeCalculo): Fraccion {
  const { condicion } = tramo;
  const proporcional = contexto.entrada.configuracion.bonificacionJornadaParcial === 'proporcional';
  if (condicion.jornada !== 'parcial' || !proporcional || condicion.horasSemanales === null) return fraccion(1);
  return menor(fraccion(1), entre(numeroDeTexto(condicion.horasSemanales), fraccion(HORAS_SEMANALES_DE_REFERENCIA)));
}

/**
 * La bonificación incentivo (D22-1, D22-2): el parámetro mensual ÷ 30 por día pagado (laborado, séptimo, asueto, permiso
 * con goce), nunca más de lo que falta del mes sumando las otras planillas. `dias` son los días pagados por tramo, con el
 * séptimo y los asuetos ya sumados. `null` si no hay días o ya se pagó todo el mes.
 */
export function calcularBonificacion(
  contexto: ContextoDeCalculo,
  dias: ReadonlyMap<TramoDeCalculo, Fraccion>,
): LineaCalculada | null {
  const concepto = contexto.conceptoDeSistema('bonificacion_incentivo');
  const mensual = centavosDeTexto(contexto.entrada.parametros.bonificacionIncentivoMensual);
  const diario = entre(mensual, fraccion(Math.min(DIAS_DE_LA_BONIFICACION, contexto.convencion.divisorMensual)));
  const partes = [...dias].map(([tramo, pagados]) => por(por(diario, pagados), factorDeLaJornada(tramo, contexto)));
  const totalDeDias = sumaDe([...dias.values()]);
  const resto = restoDelMes(aEntero(mensual), contexto.entrada.aplicadoEnElMes.get(concepto.id) ?? 0);
  const monto = Math.min(aEntero(sumaDe(partes)), resto);
  if (monto <= 0) return null;
  const valor = contexto.entrada.parametros.bonificacionIncentivoMensual;
  return lineaDe(concepto, { monto, origen: 'sistema', cantidad: aTexto(totalDeDias), valor });
}
