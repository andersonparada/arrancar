import { describe, expect, it } from 'vitest';
import type { ReporteDeCobrosDirectosDto } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import { notasDelTope } from './notas-del-tope.js';

type Cambio = NonNullable<ReporteDeCobrosDirectosDto['topeDirecto']['ultimoCambio']>;

const notas = (cambios: Partial<Cambio> | null) => {
  const ultimoCambio = cambios && {
    ...{ fecha: '2026-01-01T06:00:00.000Z', cambiadoPor: 'Berta', de: '0.00', a: '100.00', motivo: 'Lo acordó' },
    ...{ autoaprobado: false, autorizadoPor: null },
    ...cambios,
  };
  return notasDelTope({ topeDirecto: { monto: '100.00', ultimoCambio } } as ReporteDeCobrosDirectosDto);
};

describe('las notas del tope en el Excel de «Cobrado sin caja ni banco»', () => {
  it('sin cambios lo dice', () => {
    expect(notas(null)).toEqual(['Tope del cobro sin caja ni banco: Q 100.00; nunca se ha cambiado.']);
  });

  it('la medianoche de Guatemala se escribe 00:00:00, no 24:00', () => {
    const [, cambio] = notas({});

    expect(cambio).toContain('1/1/2026, 00:00:00');
    expect(cambio).not.toContain('24:00');
  });

  it.each([
    [{ autoaprobado: true }, 'autoaprobado.'],
    [{ autorizadoPor: 'Otra Persona' }, 'autorizó Otra Persona.'],
    [{}, 'sin segunda persona.'],
  ])('dice quién lo autorizó: %j', (cambios, final) => {
    expect(notas(cambios)[1]).toMatch(new RegExp(`Berta, de Q 0\\.00 a Q 100\\.00; motivo: Lo acordó; ${final}$`));
  });
});
