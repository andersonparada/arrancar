/** Medidas de una figura en el teléfono, para mostrarlas antes de guardar. El servidor las vuelve a calcular. */
import { textoACentesimas, deCentesimasDeM2 } from '../superficie/edicion-de-superficie';
import { ABREVIATURAS_DE_UNIDAD, type AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import type { Posicion } from '../../servicios/dibujos.api';
import { proyectar, type Punto } from './proyeccion';

const DIVISOR_DE_PRECISION = 1.51;

/** En metros GTM desde el primer punto, para no perder precisión. */
export function aPlano(posiciones: Posicion[], origen: Posicion | undefined = posiciones[0]): Punto[] {
  if (!origen) return [];
  const base = proyectar('gtm', origen);
  return posiciones.map((posicion) => {
    const punto = proyectar('gtm', posicion);
    return { x: punto.x - base.x, y: punto.y - base.y };
  });
}

const en = (puntos: Punto[], i: number): Punto => puntos[(i + puntos.length) % puntos.length] as Punto;
const entre = (a: Punto, b: Punto): number => Math.hypot(b.x - a.x, b.y - a.y);

export function distanciaEntre(a: Posicion, b: Posicion): number {
  const [uno, otro] = aPlano([a, b]) as [Punto, Punto];
  return entre(uno, otro);
}

/** El largo de cada lado; con la figura cerrada, incluye el que regresa a la primera esquina. */
export function lados(posiciones: Posicion[], cerrada: boolean): number[] {
  const plano = aPlano(posiciones);
  const cuantos = cerrada ? plano.length : plano.length - 1;
  return Array.from({ length: Math.max(cuantos, 0) }, (_, i) => entre(en(plano, i), en(plano, i + 1)));
}

export function areaM2(posiciones: Posicion[]): number {
  const plano = aPlano(posiciones);
  const doble = plano.reduce((suma, p, i) => suma + p.x * en(plano, i + 1).y - en(plano, i + 1).x * p.y, 0);
  return Math.abs(doble) / 2;
}

/** Margen al 95 % de una caminata de esquinas (la misma fórmula del servidor). */
export function margenM2(posiciones: Posicion[], precisiones: number[]): number {
  const plano = aPlano(posiciones);
  const varianza = plano.reduce((suma, _, i) => {
    const s = (precisiones[i] ?? 0) / DIVISOR_DE_PRECISION;
    return suma + (s / 2) ** 2 * entre(en(plano, i - 1), en(plano, i + 1)) ** 2;
  }, 0);
  return 1.96 * Math.sqrt(varianza);
}

/** En un recorrido los errores seguidos se parecen: un vértice cada tantos metros (como el servidor). */
const PASO_DEL_RECORRIDO_M = 120;

/** El punto de la orilla que queda a `avance` metros del primero. */
function puntoA(plano: Punto[], avance: number): Punto {
  let resto = avance;
  for (let i = 0; i < plano.length; i++) {
    const a = en(plano, i);
    const b = en(plano, i + 1);
    const largo = entre(a, b);
    if (resto <= largo && largo > 0) {
      return { x: a.x + ((b.x - a.x) * resto) / largo, y: a.y + ((b.y - a.y) * resto) / largo };
    }
    resto -= largo;
  }
  return en(plano, 0);
}

/** Margen al 95 % cuando hay orillas curvas: se toma un vértice cada 120 m, cuatro como mínimo. */
export function margenDeRecorridoM2(posiciones: Posicion[], precision: number): number {
  const plano = aPlano(posiciones);
  const largo = lados(posiciones, true).reduce((suma, lado) => suma + lado, 0);
  const cuantos = Math.max(4, Math.round(largo / PASO_DEL_RECORRIDO_M));
  const vertices = Array.from({ length: cuantos }, (_, i) => puntoA(plano, (largo * i) / cuantos));
  const varianza = vertices.reduce(
    (suma, _, i) =>
      suma + (precision / DIVISOR_DE_PRECISION / 2) ** 2 * entre(en(vertices, i - 1), en(vertices, i + 1)) ** 2,
    0,
  );
  return 1.96 * Math.sqrt(varianza);
}

/** Con un decimal (dos si es menos de una unidad) y ninguno en metros: nunca cuatro. */
function cifra(metros: number, ajustes: AjustesDeSuperficie): { numero: number; decimales: number } {
  const unidad = ajustes.unidadParaMostrar;
  const centesimas = textoACentesimas(metros.toFixed(2));
  const destino = { unidad, varasPorLadoDeCuerda: ajustes.varasPorLadoDeCuerda };
  const numero = Number(deCentesimasDeM2(centesimas, destino, ajustes.factores));
  return { numero, decimales: unidad === 'm2' ? 0 : numero < 1 ? 2 : 1 };
}

/** «7.9 mz, aproximada (entre 7.5 y 8.3)»; sin margen, solo la cifra y «aproximada». */
export function areaAproximada(area: number, margen: number | null, ajustes: AjustesDeSuperficie): string {
  const { numero, decimales } = cifra(area, ajustes);
  const texto = `${numero.toFixed(decimales)} ${ABREVIATURAS_DE_UNIDAD[ajustes.unidadParaMostrar]}, aproximada`;
  if (margen === null) return texto;
  const desde = cifra(Math.max(area - margen, 0), ajustes).numero.toFixed(decimales);
  const hasta = cifra(area + margen, ajustes).numero.toFixed(decimales);
  return `${texto} (entre ${desde} y ${hasta})`;
}

export const ROTULO_DE_MEDIDA = 'Medida aproximada con celular. No sirve como plano ni prueba linderos.';
