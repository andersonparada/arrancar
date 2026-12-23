import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { aEntero, fraccion, por, sumar } from '../calculo/fraccion.js';
import type { PropiedadesDeJornada } from './datos-de-jornada.js';

/** `"2.0000"` → 20000 diezmilésimas, sin pasar por punto flotante. */
function diezmilesimas(texto: string): bigint {
  const [enteros = '0', decimales = ''] = texto.split('.');
  return BigInt(enteros) * 10_000n + BigInt(decimales.padEnd(4, '0').slice(0, 4));
}

/**
 * Lo que debería cobrar un contratista por la jornada (`jornales × tarifa diaria + unidades × tarifa por unidad`), para
 * revisar su factura. No se guarda ni genera un pago. `null` si la jornada es propia o no tiene tarifas.
 */
export function montoEsperado(jornada: Readonly<PropiedadesDeJornada>): string | null {
  const { clase, tarifaDiaria, tarifaPorUnidad, jornales, unidades } = jornada;
  if (clase !== 'contratista' || (tarifaDiaria === null && tarifaPorUnidad === null)) return null;
  const porJornales = por(fraccion(aCentavos(jornales), 100), fraccion(diezmilesimas(tarifaDiaria ?? '0'), 10_000));
  const porUnidades = por(
    fraccion(aCentavos(unidades ?? '0'), 100),
    fraccion(diezmilesimas(tarifaPorUnidad ?? '0'), 10_000),
  );
  return deCentavos(aEntero(por(sumar(porJornales, porUnidades), fraccion(100))));
}
