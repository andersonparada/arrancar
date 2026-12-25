import { describe, expect, it } from 'vitest';
import { cuentaAbonada } from './cuenta-abonada.js';

const linea = (cuentaId: string, debe: number, haber: number) => ({ cuentaId, debe, haber });

describe('la cuenta que abonó la nota', () => {
  it('es la que quedó con saldo acreedor, también después de reclasificarla', () => {
    const lineas = [linea('banco', 100, 0), linea('a', 0, 100), linea('a', 100, 0), linea('b', 0, 100)];

    expect(cuentaAbonada(lineas)).toBe('b');
  });

  it('sin partida o con varias cuentas no se adivina', () => {
    expect(() => cuentaAbonada([])).toThrow('nota de Bancos');
    expect(() => cuentaAbonada([linea('a', 0, 60), linea('b', 0, 40)])).toThrow('nota de Bancos');
  });
});
