import { NATURALEZAS, type Afectaciones } from '../naturalezas.js';
import { sumaDeLineas } from './lineas.js';
import type { BasesDelRecibo, LineaCalculada } from './salida.js';

const esIngreso = (linea: LineaCalculada): boolean => linea.tipo === 'ingreso';

/** Lo que se resta de la base del ISR: la cuota laboral del IGSS (LAT; `restaDeLaBaseDelIsr` de la naturaleza). */
const restaDeLaBaseDelIsr = (linea: LineaCalculada): boolean => 'restaDeLaBaseDelIsr' in NATURALEZAS[linea.naturaleza];

/** Todo lo devengado (los ingresos). */
export const devengadoDe = (lineas: readonly LineaCalculada[]): number => sumaDeLineas(lineas, esIngreso);

/** Lo devengado en dinero: sin la especie, que el trabajador ya recibió y no se vuelve a pagar (B1). */
export const devengadoEnDineroDe = (lineas: readonly LineaCalculada[]): number =>
  sumaDeLineas(lineas, (linea) => esIngreso(linea) && !('enEspecie' in NATURALEZAS[linea.naturaleza]));

type Afectacion = keyof Afectaciones;

/** Lo que suman los ingresos que afectan una base, según la foto de las afectaciones de cada línea. */
const sumaQueAfecta = (lineas: readonly LineaCalculada[], afectacion: Afectacion): number =>
  sumaDeLineas(lineas, (linea) => esIngreso(linea) && linea.afectaciones[afectacion]);

/**
 * Las bases del recibo (§3.9, paso 4): cada línea de ingreso suma en las bases que su concepto afecta, según la foto
 * de sus afectaciones. La del ISR descuenta la cuota laboral del IGSS.
 */
export function basesDe(lineas: readonly LineaCalculada[]): BasesDelRecibo {
  const igssLaboral = sumaDeLineas(lineas, restaDeLaBaseDelIsr);
  return {
    seguridadSocial: sumaQueAfecta(lineas, 'afectaSeguridadSocial'),
    isr: Math.max(0, sumaQueAfecta(lineas, 'afectaIsr') - igssLaboral),
    ordinaria: sumaQueAfecta(lineas, 'afectaAguinaldoBono14'),
    indemnizacion: sumaQueAfecta(lineas, 'afectaIndemnizacion'),
    vacaciones: sumaQueAfecta(lineas, 'afectaVacaciones'),
  };
}
