import { describe, expect, it } from 'vitest';
import { avisoDeCuentas, estadoDeCuentas } from './estado-de-cuentas-de-partida';

const base = { puedeVer: true, cargando: false, fallo: false };

describe('estado de las cuentas de una partida', () => {
  it('distingue el fallo y el permiso faltante de no tener cuentas', () => {
    expect(estadoDeCuentas({ ...base, fallo: true }, 0)).toBe('fallo');
    expect(estadoDeCuentas({ ...base, puedeVer: false }, 0)).toBe('sin-permiso');
    expect(estadoDeCuentas(base, 0)).toBe('vacias');
    expect(estadoDeCuentas(base, 3)).toBe('listas');
    expect(estadoDeCuentas({ ...base, cargando: true }, 0)).toBe('cargando');
  });

  it('explica el fallo con el motivo real y cómo seguir', () => {
    const aviso = avisoDeCuentas('fallo', 'Sin conexión con el servidor.');
    expect(aviso.descripcion).toContain('Sin conexión con el servidor.');
    expect(aviso.descripcion).toContain('intente de nuevo');
    expect(avisoDeCuentas('sin-permiso').descripcion).toContain('permiso');
  });
});
