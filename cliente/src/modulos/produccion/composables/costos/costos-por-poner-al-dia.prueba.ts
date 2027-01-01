import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  COMO_PODER_PONER_AL_DIA,
  fraseDePendientes,
  loQueQueda,
  resumenDePuestaAlDia,
  textoDelCambio,
} from './costos-por-poner-al-dia';

const lote = (monto: string) => ({ ordenId: monto, anio: 2026, numero: 1, recetaNombre: 'Mermelada', monto });

describe('costos por poner al día', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice cuántos lotes, en singular y en plural', () => {
    expect(fraseDePendientes(1)).toBe(
      'Cambió el costo de lo ya usado en 1 lote (una compra anotada después, un flete, una rebaja u otro lote anotado con la misma fecha).',
    );
    expect(fraseDePendientes(3)).toBe(
      'Cambió el costo de lo ya usado en 3 lotes (una compra anotada después, un flete, una rebaja u otro lote anotado con la misma fecha).',
    );
  });

  it('dice si el costo sube o baja', () => {
    expect(textoDelCambio('37.50')).toMatch(/37\.50 más$/);
    expect(textoDelCambio('-12.00')).toMatch(/12\.00 menos$/);
    expect(textoDelCambio('0.00')).toBe('Sin cambio en el total');
  });

  it('el resumen no compensa lo que sube con lo que baja', () => {
    const resumen = resumenDePuestaAlDia([lote('40.00'), lote('-40.00'), lote('0.10')]);

    expect(resumen).toContain('Cambia el costo de 3 lotes');
    expect(resumen).toMatch(/40\.10 más y .*40\.00 menos/);
  });

  it('para poder poner al día nombra el permiso del catálogo, no las asignaciones', () => {
    expect(COMO_PODER_PONER_AL_DIA).toContain('el permiso «Ver y usar todas las bodegas de la empresa»');
    expect(COMO_PODER_PONER_AL_DIA).not.toContain('asignadas');
  });

  it('avisa si la cadena no terminó', () => {
    expect(loQueQueda(0)).toBeNull();
    expect(loQueQueda(1)).toContain('1 lote.');
  });
});
