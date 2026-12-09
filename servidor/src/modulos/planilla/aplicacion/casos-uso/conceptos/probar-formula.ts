import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { probarFormula } from '../../../dominio/formula/probar-formula.js';
import { usaAfiliacionLaFormula, type UsosDeFormula } from '../../../dominio/formula/usos-de-formula.js';

/** Una fórmula y los datos de ejemplo con que se prueba, como texto decimal. Nunca son de un trabajador real (S8). */
export interface SolicitudDePruebaDeFormula {
  formulaTexto: string;
  variables: Record<string, string>;
  parametros: Record<string, string>;
  conceptos: Record<string, string>;
}

export interface ResultadoDePruebaDeFormula {
  formulaTexto: string;
  /** Lo que la fórmula usa: la pantalla pide esos datos de ejemplo. */
  usos: UsosDeFormula;
  usaAfiliacion: boolean;
  /** Los datos de ejemplo que faltan; con alguno faltando no hay resultado. */
  faltantes: string[];
  /** El monto en quetzales con dos decimales, o `null` si faltan datos. */
  resultado: string | null;
}

/** Cada dato de ejemplo en un `Map`: ninguna clave de la solicitud se usa como propiedad de un objeto (S8). */
const comoMapa = (datos: Record<string, string>) => new Map(Object.entries(datos));

/**
 * Prueba una fórmula con datos de ejemplo, sin guardar nada y sin tocar la base: sirve al editor de fórmulas antes de
 * guardar el concepto.
 */
export class ProbarFormula {
  /**
   * @throws FormulaInvalida si el texto no se puede analizar o un dato de ejemplo no es un número.
   * @throws FormulaDivisionPorCero si divide entre cero con esos datos.
   * @throws FormulaResultadoInvalido si el resultado es negativo o no cabe en un monto.
   */
  ejecutar(solicitud: SolicitudDePruebaDeFormula): ResultadoDePruebaDeFormula {
    const formulaTexto = solicitud.formulaTexto.trim();
    const prueba = probarFormula(formulaTexto, {
      variables: comoMapa(solicitud.variables),
      parametros: comoMapa(solicitud.parametros),
      conceptos: comoMapa(solicitud.conceptos),
    });
    return {
      formulaTexto,
      usos: prueba.usos,
      usaAfiliacion: usaAfiliacionLaFormula(prueba.arbol),
      faltantes: prueba.faltantes,
      resultado: prueba.centavos === null ? null : deCentavos(Number(prueba.centavos)),
    };
  }
}
