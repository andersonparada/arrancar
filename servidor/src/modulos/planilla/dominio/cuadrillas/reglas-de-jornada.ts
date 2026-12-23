import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { esFechaIso } from '../fecha-iso.js';
import type { PropiedadesDeCuadrilla } from './datos-de-cuadrilla.js';
import type { DatosEscritosDeJornada } from './datos-de-jornada.js';
import { JornadaInvalida } from './errores-de-jornada.js';

const CANTIDAD = /^\d{1,8}(\.\d{1,2})?$/;
const MEDIO = 50;
const TOPE_DE_PERSONAS = 1000;
/** El tope de un lote de novedades y del alta rápida (S14). Más gente se anota en dos jornadas. */
export const TOPE_DE_PERSONAS_PROPIAS = 200;

function centesimas(texto: string, campo: string): number {
  const valor = CANTIDAD.test(texto.trim()) ? aCentavos(texto) : 0;
  if (valor <= 0) throw new JornadaInvalida('Escriba un número mayor que cero, con hasta dos decimales.', campo);
  return valor;
}

function revisarPersonas(personas: number, propia: boolean): void {
  const tope = propia ? TOPE_DE_PERSONAS_PROPIAS : TOPE_DE_PERSONAS;
  if (!Number.isInteger(personas) || personas < 1 || personas > tope) {
    throw new JornadaInvalida(`Las personas van de 1 a ${tope}. Si fueron más, anote dos jornadas.`, 'personas');
  }
}

function jornalesDe(datos: DatosEscritosDeJornada, propia: boolean): number {
  const jornales = centesimas(datos.jornales ?? String(datos.personas), 'jornales');
  if (jornales % MEDIO !== 0 || jornales > datos.personas * 100) {
    throw new JornadaInvalida('Los jornales van en días y medios días, sin pasar de uno por persona.', 'jornales');
  }
  if (propia && jornales < datos.personas * MEDIO) {
    throw new JornadaInvalida('Cada persona trabaja al menos medio día: revise los jornales.', 'jornales');
  }
  return jornales;
}

function unidadesDe(cuadrilla: Readonly<PropiedadesDeCuadrilla>, escrito: string | null): string | null {
  if (escrito === null || escrito.trim() === '') return null;
  if (cuadrilla.unidad === null) {
    throw new JornadaInvalida('La cuadrilla no mide unidades: agréguelas primero en su ficha.', 'unidades');
  }
  if (cuadrilla.clase === 'propia' && cuadrilla.conceptoDeUnidadesId === null) {
    throw new JornadaInvalida('Elija en la cuadrilla el concepto con el que se pagan las unidades.', 'unidades');
  }
  return deCentavos(centesimas(escrito, 'unidades'));
}

/** Las personas, los jornales, las unidades y las observaciones revisados y normalizados. @throws JornadaInvalida */
export function cantidadesDeLaJornada(cuadrilla: Readonly<PropiedadesDeCuadrilla>, datos: DatosEscritosDeJornada) {
  const propia = cuadrilla.clase === 'propia';
  if (!esFechaIso(datos.fecha)) throw new JornadaInvalida('Escriba la fecha de la jornada.', 'fecha');
  revisarPersonas(datos.personas, propia);
  const observaciones = datos.observaciones?.trim() || null;
  if (observaciones && observaciones.length > 300) {
    throw new JornadaInvalida('Las observaciones llevan hasta 300 letras.', 'observaciones');
  }
  return {
    personas: datos.personas,
    jornales: deCentavos(jornalesDe(datos, propia)),
    unidades: unidadesDe(cuadrilla, datos.unidades),
    observaciones,
  };
}
