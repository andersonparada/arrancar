import { describe, expect, it } from 'vitest';
import { recortarALaLegal } from './recorte-de-la-cuota.js';
import type { LineaCalculada } from './salida.js';

const linea = (naturaleza: string, origen: string, monto: number) => ({ naturaleza, origen, monto }) as LineaCalculada;

describe('recortarALaLegal', () => {
  it('baja a la legal la cuota fijada a mano que la supera', () => {
    const { lineas, recortada } = recortarALaLegal([linea('igss_laboral', 'ajuste_manual', 8000)], 4830);

    expect(recortada).toBe(true);
    expect(lineas[0]!.monto).toBe(4830);
  });

  it('respeta una cuota menor que la legal y las demás líneas', () => {
    const originales = [linea('igss_laboral', 'ajuste_manual', 4000), linea('isr', 'ajuste_manual', 9000)];

    const { lineas, recortada } = recortarALaLegal(originales, 4830);

    expect(recortada).toBe(false);
    expect(lineas).toEqual(originales);
  });
});
