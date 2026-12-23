import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { RepartoNoCuadra } from './errores-de-jornada.js';
import type { JornadaDeCuadrilla } from './jornada-de-cuadrilla.js';

/** Lo que se le anota a cada persona en el reparto. */
export interface ParteDelReparto {
  /** Nulo para quien se va a dar de alta. */
  trabajadorId: string | null;
  jornales: '0.5' | '1';
  unidades: string | null;
}

const UNIDADES = /^\d{1,8}(\.\d{1,2})?$/;

function centesimasDeUnidades(parte: ParteDelReparto): number {
  if (parte.unidades === null) return 0;
  const valor = UNIDADES.test(parte.unidades) ? aCentavos(parte.unidades) : 0;
  if (valor <= 0) throw new RepartoNoCuadra({ campo: 'asistentes', unidades: parte.unidades });
  return valor;
}

function sinRepetidos(partes: ParteDelReparto[]): boolean {
  const ids = partes.flatMap(({ trabajadorId }) => (trabajadorId === null ? [] : [trabajadorId]));
  return new Set(ids).size === ids.length;
}

/**
 * Tantas personas como la jornada, sin repetir, con la suma exacta de jornales y de unidades.
 * @throws RepartoNoCuadra con lo esperado y lo recibido.
 */
export function exigirQueCuadre(jornada: JornadaDeCuadrilla, partes: ParteDelReparto[]): void {
  const esperado = { personas: jornada.instantanea().personas, ...jornada.enCentesimas() };
  const recibido = {
    personas: partes.length,
    jornales: partes.reduce((suma, { jornales }) => suma + aCentavos(jornales), 0),
    unidades: partes.reduce((suma, parte) => suma + centesimasDeUnidades(parte), 0),
  };
  const cuadra =
    recibido.personas === esperado.personas &&
    recibido.jornales === esperado.jornales &&
    recibido.unidades === esperado.unidades;
  if (!cuadra || !sinRepetidos(partes)) {
    throw new RepartoNoCuadra({ campo: 'asistentes', esperado: comoTexto(esperado), recibido: comoTexto(recibido) });
  }
}

const comoTexto = (totales: { personas: number; jornales: number; unidades: number }) => ({
  personas: totales.personas,
  jornales: deCentavos(totales.jornales),
  unidades: deCentavos(totales.unidades),
});
