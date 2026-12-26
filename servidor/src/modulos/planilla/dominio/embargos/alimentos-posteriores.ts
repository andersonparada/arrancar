/**
 * Los alimentos que llegan después de un embargo común (`docs/modulos/diseno-planilla.md` §43.5): lo común ya retenido y no
 * entregado se frena solo en los casos de la tabla; en los demás se entrega con aviso.
 */
import type { AtrasosDelOficio, AlcanceDeLoRetenido, InicioSegunElOficio } from './datos-de-orden.js';

/** Lo que dice el oficio de unos alimentos, como está hoy o como quedaría con un cambio por autorizar. Centavos. */
export interface OficioDeAlimentos {
  /** La fecha en que la empresa recibió la orden. */
  recibidaEl: string | null;
  porCompletar: boolean;
  inicioSegunElOficio: InicioSegunElOficio | null;
  rigeDesde: string | null;
  traeAtrasos: AtrasosDelOficio | null;
  montoDeAtrasos: number | null;
  alcanzaLoRetenido: AlcanceDeLoRetenido | null;
}

/** Por qué frenan: con su cuota delante y, por los atrasos, hasta cuánto (`Infinity` sin cifra). */
export interface CausaDeFreno {
  cuota: boolean;
  atrasos: number;
  /** Algún dato del oficio no está claro o falta completarlo: aclararlo puede soltar el dinero. */
  porAclarar: boolean;
}

interface Reglas {
  /** `freno_por_alimentos_posteriores = 'siempre'`. */
  siempre: boolean;
}

function frenaPorLaCuota(oficio: OficioDeAlimentos, hasta: string): boolean {
  const { porCompletar, inicioSegunElOficio: inicio, rigeDesde, recibidaEl, alcanzaLoRetenido } = oficio;
  if (porCompletar || inicio === 'no_esta_claro' || alcanzaLoRetenido === 'si') return true;
  if (inicio === 'fecha') return rigeDesde !== null && rigeDesde <= hasta;
  return recibidaEl !== null && recibidaEl <= hasta;
}

function atrasosQueFrenan({ porCompletar, traeAtrasos, montoDeAtrasos }: OficioDeAlimentos): number {
  if (porCompletar || traeAtrasos === 'no_esta_claro') return Number.POSITIVE_INFINITY;
  if (traeAtrasos !== 'si') return 0;
  return montoDeAtrasos ?? Number.POSITIVE_INFINITY;
}

const faltaAclarar = ({ porCompletar, inicioSegunElOficio, traeAtrasos }: OficioDeAlimentos): boolean =>
  porCompletar || inicioSegunElOficio === 'no_esta_claro' || traeAtrasos === 'no_esta_claro';

/**
 * La causa de freno de unos alimentos con prioridad para lo retenido en un período que terminó el día `hasta`, con la peor
 * de sus versiones (hoy y cada cambio por autorizar); nulo si no frenan nada.
 */
export function causaDeFreno(
  versiones: readonly OficioDeAlimentos[],
  hasta: string,
  { siempre }: Reglas,
): CausaDeFreno | null {
  const causa = {
    cuota: siempre || versiones.some((oficio) => frenaPorLaCuota(oficio, hasta)),
    atrasos: Math.max(0, ...versiones.map(atrasosQueFrenan)),
    porAclarar: versiones.some(faltaAclarar),
  };
  return causa.cuota || causa.atrasos > 0 ? causa : null;
}
