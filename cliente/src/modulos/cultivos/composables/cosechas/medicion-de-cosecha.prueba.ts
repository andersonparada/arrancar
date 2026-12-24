import { describe, expect, it } from 'vitest';
import { porcentajeEscrito, toneladasDeVolumen, vistaDeMedicion, type MedicionEscrita } from './medicion-de-cosecha';

const base: MedicionEscrita = {
  metodoDeMedicion: 'bascula',
  cantidad: '',
  volumenM3: '',
  densidadTM3: '',
  mermaNormalPct: '',
};

describe('toneladasDeVolumen', () => {
  it('multiplica el volumen por la densidad', () => {
    expect(toneladasDeVolumen('40', '0.75')).toBeCloseTo(30);
  });

  it('no calcula si falta una cifra o no es mayor que cero', () => {
    expect(toneladasDeVolumen('', '0.75')).toBeNull();
    expect(toneladasDeVolumen('40', '0')).toBeNull();
    expect(toneladasDeVolumen('abc', '0.75')).toBeNull();
  });
});

describe('porcentajeEscrito', () => {
  it('vacío es cero y lee el decimal con punto', () => {
    expect(porcentajeEscrito('')).toBe(0);
    expect(porcentajeEscrito('2.5')).toBe(2.5);
  });

  it('rechaza lo que no va de 0 a 100', () => {
    expect(porcentajeEscrito('101')).toBeNull();
    expect(porcentajeEscrito('-1')).toBeNull();
    expect(porcentajeEscrito('x')).toBeNull();
  });
});

describe('vistaDeMedicion', () => {
  it('por báscula, la merma normal rebaja lo que entra a la bodega', () => {
    const vista = vistaDeMedicion({ ...base, cantidad: '100', mermaNormalPct: '2' });
    expect(vista?.medido).toBe(100);
    expect(vista?.entra).toBeCloseTo(98);
    expect(vista?.mermaPct).toBe(2);
    expect(vista?.unidad).toBeNull();
  });

  it('por volumen, calcula toneladas y lo dice en la unidad', () => {
    const vista = vistaDeMedicion({ ...base, metodoDeMedicion: 'volumen', volumenM3: '40', densidadTM3: '0.75' });
    expect(vista).toEqual({ medido: 30, entra: 30, mermaPct: 0, unidad: 't' });
  });

  it('sin cantidad o con merma inválida no hay vista', () => {
    expect(vistaDeMedicion(base)).toBeNull();
    expect(vistaDeMedicion({ ...base, cantidad: '10', mermaNormalPct: '200' })).toBeNull();
  });
});
