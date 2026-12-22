import { NATURALEZAS, type Afectaciones } from '../naturalezas.js';
import { sumaDeLineas } from './lineas.js';
import type { BasesDelRecibo, LineaCalculada } from './salida.js';

const esIngreso = (linea: LineaCalculada): boolean => linea.tipo === 'ingreso';

/** Lo que se resta de la base del ISR: la cuota laboral del IGSS (LAT; `restaDeLaBaseDelIsr` de la naturaleza). */
const restaDeLaBaseDelIsr = (linea: LineaCalculada): boolean => 'restaDeLaBaseDelIsr' in NATURALEZAS[linea.naturaleza];

/** Todo lo devengado (los ingresos). */
export const devengadoDe = (lineas: readonly LineaCalculada[]): number => sumaDeLineas(lineas, esIngreso);

/**
 * Lo que los porcentajes y las fórmulas llaman `devengado`: sin el reintegro (no es salario) ni la condonación (ese dinero
 * ya se había recibido). Quien quiera contar la condonación la marca en la base `conceptos` o la nombra en la fórmula.
 */
export const devengadoParaCalculosDe = (lineas: readonly LineaCalculada[]): number =>
  sumaDeLineas(lineas, (linea) => esIngreso(linea) && !esDelParDeCondonacion(linea) && !devuelveUnDescuento(linea));

/** Lo que se devuelve de descuentos hechos de más (un ingreso que no es salario ni costo). */
export const reintegradoDe = (lineas: readonly LineaCalculada[]): number =>
  sumaDeLineas(lineas, (linea) => devuelveUnDescuento(linea));

/** Lo devengado en dinero: sin la especie, que el trabajador ya recibió y no se vuelve a pagar (B1). */
export const devengadoEnDineroDe = (lineas: readonly LineaCalculada[]): number =>
  sumaDeLineas(lineas, (linea) => esIngreso(linea) && !('enEspecie' in NATURALEZAS[linea.naturaleza]));

/** ¿Es uno de los dos montos del par de la condonación? Nunca entran en lo disponible ni en la prelación (E3). */
export const esDelParDeCondonacion = (linea: LineaCalculada): boolean =>
  'parDeCondonacion' in NATURALEZAS[linea.naturaleza];

/** ¿Devuelve lo descontado de más? No es salario: va fuera de lo disponible y se paga completo (decisión 8 de §37.15). */
const devuelveUnDescuento = (linea: LineaCalculada): boolean => 'devuelveDescuento' in NATURALEZAS[linea.naturaleza];

/** ¿Queda fuera de lo que responde por descuentos? El par de la condonación y el reintegro (ni base embargable ni reparto). */
export const quedaFueraDeLosDescuentos = (linea: LineaCalculada): boolean =>
  esDelParDeCondonacion(linea) || devuelveUnDescuento(linea);

/**
 * Lo que los descuentos pueden tomar: lo devengado en dinero sin el par de la condonación ni el reintegro. El par se cancela
 * solo (el trabajador ya recibió el dinero) y el reintegro se paga completo; el IGSS y el ISR del ingreso de la condonación
 * se calculan sobre la base completa y se restan solo de este dinero (E3).
 */
export const disponibleDe = (lineas: readonly LineaCalculada[]): number =>
  sumaDeLineas(
    lineas,
    (linea) =>
      esIngreso(linea) &&
      !('enEspecie' in NATURALEZAS[linea.naturaleza]) &&
      !quedaFueraDeLosDescuentos(linea),
  );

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
