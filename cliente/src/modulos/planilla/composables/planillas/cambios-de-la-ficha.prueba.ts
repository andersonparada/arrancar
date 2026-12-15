import { describe, expect, it } from 'vitest';
import type { CambioDeLaFicha } from '../../servicios/planillas.api';
import { esCambioDeDinero, ordenarCambios } from './cambios-de-la-ficha';

const cambio = (papel: CambioDeLaFicha['papel'], en: string) => ({ papel, en }) as CambioDeLaFicha;

describe('cambios de la ficha', () => {
  it('cuentas y salarios cuentan como cambios de dinero', () => {
    expect(esCambioDeDinero(cambio('cambio_de_cuenta', ''))).toBe(true);
    expect(esCambioDeDinero(cambio('calculo', ''))).toBe(false);
  });

  it('ordena primero lo que mueve dinero y luego lo más reciente', () => {
    const orden = ordenarCambios([
      cambio('novedad', '2026-12-03'),
      cambio('cambio_de_salario', '2026-12-01'),
      cambio('trabajadores', '2026-12-05'),
    ]);
    expect(orden.map((c) => c.papel)).toEqual(['cambio_de_salario', 'trabajadores', 'novedad']);
  });
});
