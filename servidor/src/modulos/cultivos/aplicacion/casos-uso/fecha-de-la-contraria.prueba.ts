import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { fechaDeLaContraria } from './fecha-de-la-contraria.js';

const operador = {} as Operador;
const fechas = (primerDia: string | null) => ({ primerDiaAbierto: () => Promise.resolve(primerDia) });

describe('la fecha de la fila contraria', () => {
  it('con el mes del documento abierto es la del documento', async () => {
    expect(await fechaDeLaContraria(fechas(null), operador, '2026-01-15')).toBe('2026-01-15');
  });

  it('con el mes cerrado es el primer día abierto, nunca el día en que se anula', async () => {
    expect(await fechaDeLaContraria(fechas('2026-02-01'), operador, '2026-01-15')).toBe('2026-02-01');
  });
});
