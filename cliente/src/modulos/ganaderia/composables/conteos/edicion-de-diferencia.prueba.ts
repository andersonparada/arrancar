import { describe, expect, it } from 'vitest';
import type { LineaDeConteo } from '../../servicios/conteos.api';
import { cabezasPorAnotar, diferenciaNueva, erroresDeDiferencia, textoDeLoAnotado } from './edicion-de-diferencia';

const linea = (porAnotar?: number) => ({ diferencia: -3, porAnotar }) as LineaDeConteo;

describe('lo que falta por anotar de una diferencia', () => {
  it('sin nada anotado es toda la diferencia', () => {
    expect(cabezasPorAnotar(linea(3))).toBe(3);
    expect(textoDeLoAnotado(linea(3))).toBe('');
  });

  it('con una parte anotada propone y admite solo el resto', () => {
    expect(diferenciaNueva(linea(1)).cabezas).toBe('1');
    expect(textoDeLoAnotado(linea(1))).toBe('quedan 1 por anotar');
    expect(erroresDeDiferencia({ ...diferenciaNueva(linea(1)), cabezas: '2', detalle: 'x' }).cabezas).toContain(
      '1 a 1',
    );
  });

  it('sin nada por anotar no queda qué ofrecer', () => {
    expect(cabezasPorAnotar(linea(0))).toBe(0);
    expect(textoDeLoAnotado(linea(0))).toBe('ya anotado');
  });
});
