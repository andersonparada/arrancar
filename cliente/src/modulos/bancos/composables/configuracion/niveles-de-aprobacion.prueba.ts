import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { formatoDeNiveles, montoNormalizado, nivelesEscritos, nivelesParaGuardar } from './niveles-de-aprobacion';

describe('niveles de aprobación', () => {
  it('deja el monto con dos decimales', () => {
    expect(montoNormalizado('5000')).toBe('5000.00');
    expect(montoNormalizado('Q 5,000.5')).toBe('5000.50');
    expect(montoNormalizado('cinco')).toBeNull();
    expect(montoNormalizado('1.234')).toBeNull();
    expect(montoNormalizado('1250,50')).toBeNull();
    expect(montoNormalizado('1,5')).toBeNull();
    expect(montoNormalizado('')).toBeNull();
  });

  it('solo guarda cuando todos los niveles tienen monto', () => {
    const escritos = nivelesEscritos([{ desde: '0.00', aprobadores: 1 }]);
    expect(nivelesParaGuardar([...escritos, { desde: '50000', aprobadores: 2 }])).toEqual([
      { desde: '0.00', aprobadores: 1 },
      { desde: '50000.00', aprobadores: 2 },
    ]);
    expect(nivelesParaGuardar([...escritos, { desde: '', aprobadores: 2 }])).toBeNull();
    expect(nivelesParaGuardar([])).toBeNull();
  });

  it('se lee como una frase por nivel', () => {
    setActivePinia(createPinia());
    expect(formatoDeNiveles([{ desde: '5000.00', aprobadores: 2 }])).toMatch(/^Desde .*5,000\.00: 2 aprobadores$/);
  });
});

describe('montoNormalizado y los ceros a la izquierda', () => {
  it('los quita: el mismo monto escrito de otra forma no es un cambio', () => {
    expect(montoNormalizado('0500.00')).toBe('500.00');
    expect(montoNormalizado('000')).toBe('0.00');
    expect(montoNormalizado('00.5')).toBe('0.50');
  });
});
