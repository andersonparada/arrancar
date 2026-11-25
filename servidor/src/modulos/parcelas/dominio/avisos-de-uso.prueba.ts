import { describe, expect, it } from 'vitest';
import { AVISO_DE_INCENTIVOS_FORESTALES, AVISO_DE_LICENCIA_DEL_INAB, avisosDeCambioDeUso } from './avisos-de-uso.js';

describe('aviso del INAB', () => {
  it.each(['bosque', 'plantacion_forestal', 'conservacion'] as const)(
    'de %s a pastoreo pide la licencia',
    (anterior) => {
      expect(avisosDeCambioDeUso(anterior, { uso: 'pastoreo', licenciaInab: null })).toContain(
        AVISO_DE_LICENCIA_DEL_INAB,
      );
    },
  );

  it('desde una plantación forestal añade los incentivos', () => {
    const avisos = avisosDeCambioDeUso('plantacion_forestal', { uso: 'cultivo_anual', licenciaInab: null });

    expect(avisos).toEqual([AVISO_DE_LICENCIA_DEL_INAB, AVISO_DE_INCENTIVOS_FORESTALES]);
  });

  it('con el número de la licencia ya no repite el aviso de la licencia', () => {
    const avisos = avisosDeCambioDeUso('bosque', { uso: 'pastoreo', licenciaInab: 'INAB-123' });

    expect(avisos).toEqual([]);
  });

  it('no avisa entre usos de bosque ni desde otros usos ni sin uso anterior', () => {
    expect(avisosDeCambioDeUso('bosque', { uso: 'conservacion', licenciaInab: null })).toEqual([]);
    expect(avisosDeCambioDeUso('pastoreo', { uso: 'bosque', licenciaInab: null })).toEqual([]);
    expect(avisosDeCambioDeUso(null, { uso: 'pastoreo', licenciaInab: null })).toEqual([]);
  });

  it('el texto no cita el artículo de la ley', () => {
    expect(AVISO_DE_LICENCIA_DEL_INAB).not.toMatch(/art[ií]culo|art\./i);
  });
});
