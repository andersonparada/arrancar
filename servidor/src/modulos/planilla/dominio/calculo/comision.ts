import { entre, aEntero, fraccion } from './fraccion.js';
import type { CondicionDeCalculo } from './entrada.js';
import type { LineaCalculada } from './salida.js';

/**
 * Lo común de las comisiones (PL-COM, `diseno-dia-de-la-cuadrilla.md` §24.3): los conceptos de sistema que las
 * acompañan, qué líneas son comisión y quién recibe la sexta parte.
 */
export const SEPTIMO_DE_COMISION = 'septimo_de_comision';
export const ASUETO_DE_COMISION = 'asueto_de_comision';
export const COMPLEMENTO_DE_COMISION = 'complemento_de_comision';

export const CLAVES_DE_COMISION: ReadonlySet<string> = new Set([
  SEPTIMO_DE_COMISION,
  ASUETO_DE_COMISION,
  COMPLEMENTO_DE_COMISION,
]);

/**
 * ¿Es una comisión ganada? Se decide por la naturaleza y no por el origen: la de una novedad o la de la condición (monto
 * fijo, porcentaje o fórmula). Lo que el motor agrega (su asueto y su sexta parte) no lo es.
 */
export const esComision = ({ naturaleza, claveDeSistema, monto }: LineaCalculada): boolean =>
  naturaleza === 'comision' && !CLAVES_DE_COMISION.has(claveDeSistema ?? '') && monto > 0;

/** Sueldo por mes o quincena (también el de un mixto): la ley da por incluido su descanso (CT art. 129). */
export const tieneSueldoPorMesOQuincena = ({
  tipoDePago,
  unidadDelSalario,
}: Pick<CondicionDeCalculo, 'tipoDePago' | 'unidadDelSalario'>): boolean =>
  (tipoDePago === 'sueldo' || tipoDePago === 'mixto') &&
  (unidadDelSalario === 'mes' || unidadDelSalario === 'quincena');

/** La sexta parte, al centavo. */
export const sextaParte = (monto: number): number => aEntero(entre(fraccion(monto), fraccion(6)));
