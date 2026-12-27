import { describe, expect, it } from 'vitest';
import {
  bajaNueva,
  datosDeBaja,
  erroresDeBaja,
  pideCausa,
  pideDetalle,
  puedeEstarEnRetiro,
  resumenDeBaja,
} from './edicion-de-baja';

const enKilos = (texto: string) => Number(texto) / 2;

describe('edición de la baja', () => {
  it('la muerte pide causa y «otra» o el robo piden detalle', () => {
    expect(pideCausa('muerte')).toBe(true);
    expect(pideCausa('robo')).toBe(false);
    expect(pideDetalle({ tipo: 'muerte', causa: 'otra' })).toBe(true);
    expect(pideDetalle({ tipo: 'muerte', causa: 'enfermedad' })).toBe(false);
    expect(pideDetalle({ tipo: 'robo', causa: null })).toBe(true);
  });
  it('solo consumo y donación pueden estar en retiro', () => {
    expect(puedeEstarEnRetiro('consumo_interno')).toBe(true);
    expect(puedeEstarEnRetiro('muerte')).toBe(false);
  });
  it('lista lo que falta', () => {
    const errores = erroresDeBaja({ ...bajaNueva(null, '2026-01-01'), tipo: 'muerte' });
    expect(errores.animalId).toBeDefined();
    expect(errores.causa).toBeDefined();
  });
  it('manda el peso en kilos y la causa solo en la muerte', () => {
    const base = {
      ...bajaNueva('a1', '2026-01-01'),
      tipo: 'robo' as const,
      detalleDeCausa: 'Se lo llevaron',
      peso: '100',
    };
    const datos = datosDeBaja({ ...base, causa: 'otra' }, enKilos);
    expect(datos?.pesoKg).toBe('50.00');
    expect(datos?.causa).toBeNull();
  });
});

describe('resumen de la baja', () => {
  it('nombra al animal y, si no sabe su nombre, no escribe «a el»', () => {
    const baja = { ...bajaNueva(null, '2026-01-01'), tipo: 'muerte' as const };
    expect(resumenDeBaja({ ...baja, animalTexto: 'S-B3' })).toContain('Se dará de baja a S-B3 por muerte');
    expect(resumenDeBaja(baja)).toContain('Se dará de baja al animal por muerte');
  });
});
