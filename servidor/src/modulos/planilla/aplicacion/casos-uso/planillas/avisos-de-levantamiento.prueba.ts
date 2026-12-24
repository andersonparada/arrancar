import { describe, expect, it } from 'vitest';
import type { CierreDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import { avisosDeLevantamientos } from './avisos-de-levantamiento.js';

const descuentos = (pendiente: boolean, personas: string[]) =>
  ({
    hayLevantamientoPorAutorizar: () => Promise.resolve(pendiente),
    personasConOrdenLevantada: () => Promise.resolve(personas),
  }) as unknown as CierreDeDescuentos;

const consulta = { planillaId: 'p', hoy: '2026-12-24' };

describe('avisos de levantamientos', () => {
  it('sin nada que revisar no avisa', async () => {
    expect(await avisosDeLevantamientos(descuentos(false, []), { ...consulta, verEmbargos: true })).toEqual([]);
  });

  it('a quien ve embargos le dice de quién es la orden levantada y que termine la orden', async () => {
    const avisos = await avisosDeLevantamientos(descuentos(true, ['Berta López']), { ...consulta, verEmbargos: true });

    expect(avisos.map(({ codigo }) => codigo)).toEqual(['levantamiento_por_autorizar', 'orden_levantada_vigente']);
    expect(avisos[1]!.detalle).toContain('Berta López');
  });

  it('a quien no los ve le da un solo texto, sin nombre ni la palabra embargo', async () => {
    const avisos = await avisosDeLevantamientos(descuentos(true, ['Berta López']), {
      ...consulta,
      verEmbargos: false,
    });

    expect(avisos).toHaveLength(1);
    expect(avisos[0]!.codigo).toBe('descuentos_por_revisar');
    expect(avisos[0]!.detalle).not.toMatch(/embargo|Berta/i);
  });
});
