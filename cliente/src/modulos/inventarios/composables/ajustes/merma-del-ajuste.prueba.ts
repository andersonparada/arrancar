import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CalculoDeMerma } from '../../servicios/ajustes.api';
import { explicacionDeMerma, insigniaDeMerma } from './merma-del-ajuste';
import { opcionesDeCausaDeFaltante } from './soporte-mientras-espera';

const calculo: CalculoDeMerma = {
  articuloId: 'a',
  articuloNombre: 'Molida',
  unidadNombre: 'Libra',
  porcentaje: '2.000',
  conteoAnterior: { numero: 3, fecha: '2026-03-05' },
  vendido: '118.0000',
  falto: '2.5000',
  tope: '2.3600',
  sinMermaPor: null,
};

describe('la merma en la ficha del ajuste', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('explica el cálculo o por qué no se separó', () => {
    expect(explicacionDeMerma(calculo)[1]).toContain('(2 % de lo vendido)');
    expect(explicacionDeMerma({ ...calculo, sinMermaPor: 'falta_dictamen' })).toEqual([
      'No se separó merma: falta un dictamen vigente.',
    ]);
  });

  it('el IVA queda por confirmar hasta que haya acta', () => {
    expect(insigniaDeMerma({ ivaPorConfirmar: true, conSoporte: false }, 'aprobado')?.tono).toBe('trigo');
    expect(insigniaDeMerma({ ivaPorConfirmar: true, conSoporte: true }, 'aprobado')?.texto).toBe('IVA: con acta');
    expect(insigniaDeMerma({ ivaPorConfirmar: false, conSoporte: false }, 'aprobado')).toBeNull();
    expect(insigniaDeMerma({ ivaPorConfirmar: true, conSoporte: false }, 'anulado')).toBeNull();
  });

  it('la merma solo se ofrece en la línea que ya lo es', () => {
    const valores = (causa: 'merma_normal' | 'robo_o_hurto') =>
      opcionesDeCausaDeFaltante({ causa }).map((opcion) => opcion.valor);
    expect(valores('merma_normal')).toContain('merma_normal');
    expect(valores('robo_o_hurto')).not.toContain('merma_normal');
  });
});
