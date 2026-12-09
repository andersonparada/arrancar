import { convencionDe, estaEnElRango, type Convencion } from './calendario-de-calculo.js';
import type { ConceptoDeCalculo, EntradaDeCalculo, NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { ConceptoDeSistemaFaltante } from './errores-de-calculo.js';
import type { Fraccion } from './fraccion.js';
import { porcentajeDeTexto } from './dinero.js';
import { fraccion, sumar } from './fraccion.js';

/** La entrada con lo que todos los pasos del cálculo consultan: la convención de días y los conceptos por id y por clave. */
export interface ContextoDeCalculo {
  entrada: EntradaDeCalculo;
  convencion: Convencion;
  /** `1 + recargo de las horas extra`, como fracción. */
  recargoDeHorasExtra: Fraccion;
  conceptoPorId: ReadonlyMap<string, ConceptoDeCalculo>;
  conceptoPorCodigo: ReadonlyMap<string, ConceptoDeCalculo>;
  conceptoDeSistema: (clave: string) => ConceptoDeCalculo;
}

export function crearContexto(entrada: EntradaDeCalculo): ContextoDeCalculo {
  const porClave = new Map<string, ConceptoDeCalculo>();
  for (const concepto of entrada.conceptos) {
    if (concepto.claveDeSistema !== null) porClave.set(concepto.claveDeSistema, concepto);
  }
  return {
    entrada,
    convencion: convencionDe(entrada.periodicidad, entrada.periodo.hasta, entrada.configuracion.diasPorMes),
    recargoDeHorasExtra: sumar(fraccion(1), porcentajeDeTexto(entrada.parametros.recargoHoraExtraPct)),
    conceptoPorId: new Map(entrada.conceptos.map((concepto) => [concepto.id, concepto])),
    conceptoPorCodigo: new Map(entrada.conceptos.map((concepto) => [concepto.codigo, concepto])),
    conceptoDeSistema(clave) {
      const concepto = porClave.get(clave);
      if (concepto === undefined) throw new ConceptoDeSistemaFaltante(clave);
      return concepto;
    },
  };
}

/** El tramo de la condición que rige en la fecha; fuera de todos, el primero (antes) o el último (después). */
export function tramoDeLaFecha(tramos: readonly TramoDeCalculo[], fecha: string): TramoDeCalculo | undefined {
  const dentro = tramos.find((tramo) => estaEnElRango(fecha, tramo));
  if (dentro !== undefined) return dentro;
  const primero = tramos[0];
  return primero !== undefined && fecha < primero.desde ? primero : tramos[tramos.length - 1];
}

/** Las novedades vigentes de una clase, de los datos del período o de los previos. */
export const novedadesDe = (novedades: readonly NovedadDeCalculo[], ...clases: string[]): NovedadDeCalculo[] =>
  novedades.filter((novedad) => clases.includes(novedad.clase));
