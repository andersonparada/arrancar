/**
 * Una tabla de coordenadas en metros leída con cada sistema que usan los planos del país. Nada se adivina: se muestran
 * las tres lecturas, con la distancia de cada una al punto de la parcela, y el usuario decide.
 */
import { revisarFigura, type FiguraLeida } from './figura-leida.js';
import { estaEnGuatemala } from './geometria.js';
import { desproyectar, SISTEMAS_PLANOS, type Posicion, type Punto, type SistemaPlano } from './proyeccion.js';

export const FILAS_DE_TABLA = { minimo: 3, maximo: 500 } as const;
/** Fuera de este rango no hay coordenada de Guatemala y la proyección inversa ni siquiera da un número. */
export const CIFRAS_DE_TABLA = { minima: -1_000_000, maxima: 3_000_000 } as const;

export interface LecturaDeSistema {
  sistema: SistemaPlano;
  figura: FiguraLeida;
  /** Ningún punto queda en el país, ni siquiera con este sistema. */
  fueraDelPais: boolean;
  /** Con X e Y volteadas todos los puntos caerían en Guatemala. */
  parecenInvertidas: boolean;
}

const invertida = ({ x, y }: Punto): Punto => ({ x: y, y: x });

function leerCon(sistema: SistemaPlano, filas: Punto[], punto: Posicion | null): LecturaDeSistema {
  const posiciones = filas.map((fila) => desproyectar(sistema, fila));
  const todasDentro = posiciones.every(estaEnGuatemala);
  const cruda = { nombre: null, partes: [[posiciones]], seCerro: false, problema: null };
  return {
    sistema,
    figura: revisarFigura(cruda, punto),
    fueraDelPais: !posiciones.some(estaEnGuatemala),
    parecenInvertidas: !todasDentro && filas.every((fila) => estaEnGuatemala(desproyectar(sistema, invertida(fila)))),
  };
}

export const leerTabla = (filas: Punto[], punto: Posicion | null): LecturaDeSistema[] =>
  SISTEMAS_PLANOS.map((sistema) => leerCon(sistema, filas, punto));
