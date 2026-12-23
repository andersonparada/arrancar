import { describe, expect, it } from 'vitest';
import { fechasDeLaCorreccion } from './fechas-de-la-correccion.js';

const HOY = '2026-07-15';
const contable = (real: string, inicio: string | null = '2026-01-01') =>
  fechasDeLaCorreccion(real, { hoy: HOY, inicio }).fechaContable;

describe('las fechas del anticipo correcto', () => {
  it('del mismo mes, la partida lleva la real; de otro mes, la de la corrección', () => {
    expect(contable('2026-07-03')).toBe('2026-07-03');
    expect(contable('2026-07-03', null)).toBe('2026-07-03');
    expect(contable('2026-06-30')).toBe(HOY);
  });

  it('del mismo mes pero anterior al inicio contable, la de la corrección', () => {
    expect(contable('2026-07-03', '2026-07-10')).toBe(HOY);
  });

  it('el documento y la entrega guardan siempre la real, que no puede ser futura', () => {
    const fechas = fechasDeLaCorreccion('2026-05-02', { hoy: HOY, inicio: null });

    expect(fechas).toMatchObject({ fecha: '2026-05-02', entregadoEn: new Date('2026-05-02T18:00:00Z') });
    expect(() => contable('2026-07-16')).toThrow();
  });
});
