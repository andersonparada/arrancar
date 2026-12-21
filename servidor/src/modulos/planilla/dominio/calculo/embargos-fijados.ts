import { devengadoEnDineroDe } from './bases.js';
import type { MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import type { DiasDelTramo } from './dias.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { sumaDeLineas } from './lineas.js';
import { noSuperaElMinimo } from './minimo.js';
import { esAlimentosVigentes, fechaDeLaOrden, porNotificacion } from './orden-de-embargos.js';
import type { LineaCalculada } from './salida.js';
import { esEmbargo } from '../datos-de-descuento.js';

/** Una línea de embargo que alguien fijó a mano: se respeta, pero cuenta en los topes de la ley (CT arts. 96 y 97). */
export interface EmbargoFijado {
  descuento: DescuentoDeCalculo;
  monto: number;
}

/** Los embargos fijados a mano, entre las líneas del recibo, en el orden de su notificación. */
export function embargosFijadosDe(contexto: ContextoDeEmbargos, lineas: readonly LineaCalculada[]): EmbargoFijado[] {
  const fijados: EmbargoFijado[] = [];
  for (const linea of lineas) {
    const descuento = contexto.entrada.descuentos.find(({ id }) => id === linea.descuentoProgramadoId);
    if (linea.tipo === 'descuento' && descuento !== undefined && esEmbargo(descuento.clase))
      fijados.push({ descuento, monto: linea.monto });
  }
  return fijados.sort((a, b) => porNotificacion(a.descuento, b.descuento));
}

/** Lo que ya retienen las líneas fijadas, por clase de embargo. */
export function retenidoPorLoFijado(fijados: readonly EmbargoFijado[]): { alimentos: number; comunes: number } {
  const suma = (alimentos: boolean) =>
    fijados
      .filter(({ descuento }) => esAlimentosVigentes(descuento) === alimentos)
      .reduce((total, { monto }) => total + monto, 0);
  return { alimentos: suma(true), comunes: suma(false) };
}

/** El contexto sin los descuentos ya fijados: esos no se vuelven a calcular desde su descuento programado. */
export function sinLosYaFijados<C extends ContextoDeEmbargos>(contexto: C, lineas: readonly LineaCalculada[]): C {
  const fijados = new Set(lineas.map((linea) => linea.descuentoProgramadoId).filter((id) => id !== null));
  const { entrada } = contexto;
  return { ...contexto, entrada: { ...entrada, descuentos: entrada.descuentos.filter(({ id }) => !fijados.has(id)) } };
}

const NATURALEZAS_DEL_ESTADO = ['igss_laboral', 'isr'];

/** El margen del recibo ya calculado: el devengado menos lo que retuvieron el IGSS y el ISR. */
export function margenDeLasLineas(
  contexto: ContextoDeCalculo,
  datos: { dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[] },
): MargenDelRecibo {
  const { dias, lineas } = datos;
  const retenido = sumaDeLineas(
    lineas,
    (linea) => linea.tipo === 'descuento' && NATURALEZAS_DEL_ESTADO.includes(linea.naturaleza),
  );
  return {
    lineas,
    disponible: devengadoEnDineroDe(lineas) - retenido,
    retenido,
    noSuperaElMinimo: noSuperaElMinimo(contexto, dias, lineas),
  };
}

/** Lo que una línea fijada acumula en su clase junto a las fijadas antes (por fecha) y el tope que le toca. */
export interface TopeDeLoFijado {
  descuento: DescuentoDeCalculo;
  acumulado: number;
}

/** Cada fijada con lo acumulado hasta ella dentro de su clase, en el orden de notificación. */
export function acumuladoDeLoFijado(fijados: readonly EmbargoFijado[], alimentos: boolean): TopeDeLoFijado[] {
  let acumulado = 0;
  return fijados
    .filter(({ descuento }) => esAlimentosVigentes(descuento) === alimentos)
    .map(({ descuento, monto }) => ({ descuento, acumulado: (acumulado += monto) }));
}

/** ¿Hay una fijada de la misma clase con una orden más reciente que `descuento`? Esa le quitó el margen. */
export const hayFijadaMasReciente = (
  descuento: DescuentoDeCalculo,
  fijados: readonly EmbargoFijado[],
  alimentos: boolean,
): boolean =>
  fijados.some(
    (fijado) =>
      esAlimentosVigentes(fijado.descuento) === alimentos &&
      fechaDeLaOrden(fijado.descuento) > fechaDeLaOrden(descuento),
  );
