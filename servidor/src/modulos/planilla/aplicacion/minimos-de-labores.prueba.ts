import { describe, expect, it } from 'vitest';
import { DATOS_PATRONALES_POR_OMISION } from '../dominio/datos-patronales.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import { MinimosDeLaLey } from './minimos-de-labores.js';

const DIARIOS: Record<string, string> = {
  'no_agricola/1': '130.00',
  'no_agricola/2': '125.00',
  'agricola/2': '119.21',
};

const minimos = new MinimosDeLaLey(
  {
    circunscripcionDe: async (departamento) =>
      departamento === '99' ? null : ({ circunscripcion: departamento === '01' ? 1 : 2 } as never),
    salarioMinimo: async (actividad, circunscripcion, fecha) => {
      const diario = DIARIOS[`${actividad}/${circunscripcion}`];
      if (!diario) throw new ParametroSinVigencia('salario mínimo', fecha);
      return { diario } as never;
    },
    cambiosDeSalarioMinimo: async () => [],
  },
  { obtener: async () => DATOS_PATRONALES_POR_OMISION },
);

const diario = (departamentos: (string | null)[], actividad: 'agricola' | null = null) =>
  minimos.diario({ actividad, departamentos, fecha: '2026-12-23' });

describe('el mínimo contra el que se mira una labor', () => {
  it('usa la actividad de la empresa si la labor no dice otra, y el mayor de sus fincas', async () => {
    expect(await diario(['05', '01'])).toBe('130.00');
    expect(await diario(['05'], 'agricola')).toBe('119.21');
  });

  it('no adivina sin departamento, circunscripción o cifra', async () => {
    expect(await diario([null, '99'])).toBeNull();
    expect(await diario(['01'], 'agricola')).toBeNull();
  });
});
