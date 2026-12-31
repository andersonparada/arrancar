import { lineasDelAsuetoDeComision } from './asueto-de-comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { lineaDelMinimoDeComision } from './minimo-de-comision.js';
import { lineasDeLaSextaParte } from './sexta-parte-de-comision.js';
import type { LineaCalculada } from './salida.js';

/**
 * Lo que las comisiones del recibo traen consigo, en orden: la sexta parte de cada una, el asueto de la comisión
 * (de quien cobra solo comisión o de todos, si la empresa lo encendió) y, al final, su complemento al salario mínimo. Sin comisiones ni «solo comisión» no agrega nada.
 */
export function lineasDeLasComisiones(
  contexto: ContextoDeCalculo,
  { dias, lineas }: { dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[] },
): LineaCalculada[] {
  if (contexto.entrada.diasDelGocePagado !== undefined) return [];
  const propias = [...lineasDeLaSextaParte(contexto, lineas), ...lineasDelAsuetoDeComision(contexto, lineas)];
  return [...propias, ...lineaDelMinimoDeComision(contexto, { dias, lineas: [...lineas, ...propias] })];
}
