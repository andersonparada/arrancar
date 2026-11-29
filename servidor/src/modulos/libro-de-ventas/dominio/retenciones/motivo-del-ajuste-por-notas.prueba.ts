import { describe, expect, it } from 'vitest';
import { motivoConNotas, motivoSinNotas } from './motivo-del-ajuste-por-notas.js';

describe('motivo del ajuste por notas de crédito', () => {
  it('sin ajuste a mano, el motivo es el de las notas', () => {
    expect(motivoConNotas('Ajuste por la nota de crédito N-1', null)).toBe('Ajuste por la nota de crédito N-1');
  });

  it('conserva el del ajuste a mano detrás del de las notas y lo reemplaza si cambia la nota', () => {
    const uno = motivoConNotas('Ajuste por la nota de crédito N-1', 'el cliente retuvo menos');
    const dos = motivoConNotas('Ajuste por la nota de crédito N-2', uno);

    expect(dos).toBe('Ajuste por la nota de crédito N-2 | el cliente retuvo menos');
  });

  it('al quitar las notas devuelve el motivo manual, ninguno si el monto es el propuesto o uno genérico si no lo es', () => {
    const conManual = {
      monto: 7_500,
      montoPropuesto: 18_000,
      motivoDelAjuste: 'Ajuste por la nota de crédito N-1 | a mano',
    };
    const sinManual = { monto: 9_000, montoPropuesto: 18_000, motivoDelAjuste: 'Ajuste por la nota de crédito N-1' };

    expect(motivoSinNotas(conManual, 15_000)).toBe('a mano');
    expect(motivoSinNotas(sinManual, 18_000)).toBeNull();
    expect(motivoSinNotas(sinManual, 15_000)).toContain('a mano');
  });
});
