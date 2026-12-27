import { describe, expect, it } from 'vitest';
import { deUnSoloBeneficiario, repartirLaDevolucion, totalDevolvible } from './lineas-por-devolver.js';

const linea = (lineaDeReciboId: string, devolvible: number) => ({
  lineaDeReciboId,
  devolvible,
  retenido: 1000,
  correcto: 0,
  rehecho: {},
});

describe('las líneas de una devolución', () => {
  const lineas = [linea('una', 300), linea('dos', 500), linea('tres', 200)];

  it('cada solicitud es de un solo beneficiario: el de la más antigua', () => {
    const suyas = deUnSoloBeneficiario(lineas, (id) => (id === 'dos' ? 'otro' : 'primero'));

    expect(suyas.map(({ lineaDeReciboId }) => lineaDeReciboId)).toEqual(['una', 'tres']);
    expect(totalDevolvible(suyas)).toBe(500);
  });

  it('reparte desde la primera sin pasar de cada una', () => {
    const repartido = repartirLaDevolucion(lineas, 600);

    expect(repartido.map(({ lineaDeReciboId, monto }) => [lineaDeReciboId, monto])).toEqual([
      ['una', 300],
      ['dos', 300],
    ]);
  });
});
