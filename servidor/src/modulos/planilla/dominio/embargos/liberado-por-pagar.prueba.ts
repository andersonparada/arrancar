import { describe, expect, it } from 'vitest';
import { liberadoPorPagar } from './liberado-por-pagar.js';
import type { LiberacionDeLaLinea, LineaRetenida } from './retencion.js';
import { comun, lineaRetenida, oficio, persona, posteriores } from './retenciones.soporte.js';

const liberacion = (autorizacionId: string, monto: number, nombradas: string[]): LiberacionDeLaLinea => ({
  monto,
  nombradas,
  porPagar: { autorizacionId, monto, propia: false },
});

const autorizada = (mes: 'octubre' | 'noviembre', nombradas: string[], monto = 30_000): LineaRetenida =>
  lineaRetenida(mes, { liberable: monto, liberaciones: [liberacion(mes, monto, nombradas)] });

/** Unos alimentos que llegan después y traen atrasos sin cifra: frenan lo común entero. */
const conAlimentos = (lineas: LineaRetenida[], montoDeAtrasos: number | null = null) =>
  persona({
    lineas,
    ordenesDeHoy: [comun(), posteriores()],
    oficios: [oficio({ traeAtrasos: 'si', montoDeAtrasos })],
  });

const montos = (liberado: ReturnType<typeof liberadoPorPagar>, lineaId: string) =>
  (liberado.get(lineaId) ?? []).map(({ monto }) => monto);

const REGLAS = { siempre: false };

describe('lo liberado que se puede pagar hoy', () => {
  it('lo autorizado sale entero mientras su resolución nombre a lo que frena', () => {
    const liberado = liberadoPorPagar(conAlimentos([autorizada('octubre', ['comun', 'alimentos'])]), REGLAS);

    expect(liberado.get('octubre')).toEqual([{ autorizacionId: 'octubre', monto: 30_000, propia: false }]);
  });

  it('una orden que llega después de autorizar y que la resolución no nombra lo frena', () => {
    const liberado = liberadoPorPagar(conAlimentos([autorizada('octubre', ['comun'])]), REGLAS);

    expect(montos(liberado, 'octubre')).toEqual([]);
  });

  it('los atrasos con cifra que pasan a otra línea al pagarse la reciente no salen en el mismo pago', () => {
    const lineas = [autorizada('octubre', ['comun']), autorizada('noviembre', ['comun', 'alimentos'])];

    const liberado = liberadoPorPagar(conAlimentos(lineas, 30_000), REGLAS);

    expect(montos(liberado, 'noviembre')).toEqual([30_000]);
    expect(montos(liberado, 'octubre')).toEqual([]);
  });

  it('de dos liberaciones de una línea, cada una con lo que su resolución levanta', () => {
    const liberaciones = [liberacion('sin', 10_000, ['comun']), liberacion('con', 20_000, ['comun', 'alimentos'])];
    const linea = lineaRetenida('octubre', { liberable: 30_000, liberaciones });

    const liberado = liberadoPorPagar(conAlimentos([linea]), REGLAS);

    expect(liberado.get('octubre')).toEqual([{ autorizacionId: 'con', monto: 20_000, propia: false }]);
  });

  it('sin nada autorizado no mide', () => {
    expect(liberadoPorPagar(conAlimentos([lineaRetenida('octubre')]), REGLAS).size).toBe(0);
  });
});
