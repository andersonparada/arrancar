import { centesimasATexto, textoACentesimas } from './superficie.js';

/** Un inmueble ligado a la parcela, con lo que suman las porciones de todas las parcelas que lo abarcan. */
export interface InmuebleConPorciones {
  inmuebleNombre: string;
  /** Superficie registral del inmueble, en m² con dos decimales; nulo si no se conoce. */
  superficieRegistralM2: string | null;
  /** La suma de las porciones de todas las parcelas ligadas a ese inmueble, en m² con dos decimales. */
  sumaDePorcionesM2: string;
}

/** Lo que hace falta de la parcela para revisar sus porciones. */
export interface PorcionesDeLaParcela {
  superficieTotalM2: string | null;
  /** La porción de cada inmueble ligado (nulo si no se escribió). */
  porciones: Array<string | null>;
}

const enM2 = (texto: string): string => `${centesimasATexto(textoACentesimas(texto))} m²`;

function pasaLaSuperficieRegistral({ superficieRegistralM2, sumaDePorcionesM2 }: InmuebleConPorciones): boolean {
  if (superficieRegistralM2 === null) return false;
  return textoACentesimas(sumaDePorcionesM2) > textoACentesimas(superficieRegistralM2);
}

/**
 * Aviso (nunca bloqueo, `docs/modulos/diseno-parcelas.md` §4.2) por cada inmueble cuyas porciones, sumadas entre todas
 * las parcelas, pasan su superficie registral.
 */
export function avisosDePorcionesDelInmueble(inmuebles: InmuebleConPorciones[]): string[] {
  return inmuebles
    .filter(pasaLaSuperficieRegistral)
    .map(
      (inmueble) =>
        `Las porciones ligadas al inmueble "${inmueble.inmuebleNombre}" suman ${enM2(inmueble.sumaDePorcionesM2)} y pasan ` +
        `su superficie registral de ${enM2(inmueble.superficieRegistralM2 ?? '0')}.`,
    );
}

/**
 * Aviso si la suma de las porciones de la parcela no coincide con su superficie total. No se compara si la parcela no
 * tiene medición, no liga inmuebles o alguna porción quedó sin escribir (no hay con qué sumar).
 */
export function avisosDePorcionesDeLaParcela({ superficieTotalM2, porciones }: PorcionesDeLaParcela): string[] {
  if (superficieTotalM2 === null || porciones.length === 0 || porciones.includes(null)) return [];
  const suma = porciones.reduce((acumulado, porcion) => acumulado + textoACentesimas(porcion ?? '0'), 0);
  if (suma === textoACentesimas(superficieTotalM2)) return [];
  return [
    `Las porciones de los inmuebles suman ${enM2(centesimasATexto(suma))} y la superficie total de la parcela es ` +
      `${enM2(superficieTotalM2)}.`,
  ];
}

export const AVISO_DE_MADRE_CON_USO =
  'Esta parcela tiene subparcelas activas y también un uso vigente. En el reporte de superficie por uso cuentan solo ' +
  'las subparcelas; para repartir los costos comunes de la finca, este uso vale para la tierra sin dividir y para las ' +
  'subparcelas que no tienen uso propio. No lo cierre si esa tierra se sigue cultivando.';

/**
 * Aviso si una madre con subparcelas activas tiene un uso vigente. El reporte de superficie cuenta solo las hojas
 * (`diseno-parcelas.md` §3.2), pero la superficie cultivable del reparto sí usa el de la madre
 * (`diseno-centros-de-costo.md` §4.1): el texto no debe invitar a quitarlo.
 */
export function avisosDeMadreConUso(hijasActivas: number, tieneUsoVigente: boolean): string[] {
  return hijasActivas > 0 && tieneUsoVigente ? [AVISO_DE_MADRE_CON_USO] : [];
}

/**
 * Notas del reporte de superficie: cuenta solo las parcelas sin subparcelas (§3.1), así que una madre medida cuyas
 * subparcelas no tienen medición no aparece en las cifras. Los códigos se muestran hasta un tope.
 */
export function notasDeSuperficie(codigosDeMadres: string[]): string[] {
  if (codigosDeMadres.length === 0) return [];
  const cuantas = codigosDeMadres.length;
  const resto = cuantas > 10 ? ` y ${cuantas - 10} más` : '';
  return [
    `La superficie de ${cuantas === 1 ? 'una parcela medida' : `${cuantas} parcelas medidas`} no se cuenta porque ` +
      `${cuantas === 1 ? 'tiene' : 'tienen'} subparcelas sin medición: ${codigosDeMadres.slice(0, 10).join(', ')}${resto}. ` +
      'Registre la medición de sus subparcelas.',
  ];
}
