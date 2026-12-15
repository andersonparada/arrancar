import { describe, expect, it } from 'vitest';
import { erroresDeForzado, forzadoDe, quitarForzado } from './forzado-de-retiro';

describe('forzado de retiro', () => {
  it('sin pedirlo no manda nada ni exige motivo', () => {
    const e = { pideForzar: false, motivoDeForzado: '' };
    expect(forzadoDe(e)).toBeNull();
    expect(erroresDeForzado(e)).toEqual({});
  });
  it('pedido, exige de 10 a 300 letras', () => {
    expect(erroresDeForzado({ pideForzar: true, motivoDeForzado: 'corto' }).motivo).toBeDefined();
    expect(erroresDeForzado({ pideForzar: true, motivoDeForzado: 'x'.repeat(301) }).motivo).toBeDefined();
    expect(erroresDeForzado({ pideForzar: true, motivoDeForzado: 'Urgencia del dueño' })).toEqual({});
  });
  it('manda el motivo recortado', () => {
    expect(forzadoDe({ pideForzar: true, motivoDeForzado: '  Urgencia del dueño ' })).toEqual({
      motivo: 'Urgencia del dueño',
    });
  });
  it('quitarForzado vuelve al principio: sin pedirlo y sin motivo', () => {
    const e = { pideForzar: true, motivoDeForzado: 'El comprador pidió el animal' };
    quitarForzado(e);
    expect(e).toEqual({ pideForzar: false, motivoDeForzado: '' });
    expect(forzadoDe(e)).toBeNull();
  });
});
