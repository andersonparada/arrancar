import { describe, expect, it } from 'vitest';
import { consultaDeSalidas, filtroInicialDeSalidas, rangoAlReves } from './filtros-de-salidas';

describe('filtros de salidas', () => {
  it('abre con las vigentes y no manda lo vacío', () => {
    const filtro = filtroInicialDeSalidas();
    expect(filtro.estado).toBe('vigente');
    expect(consultaDeSalidas(filtro)).toEqual({
      localidadId: undefined,
      estado: 'vigente',
      desde: undefined,
      hasta: undefined,
    });
  });
  it('detecta el rango al revés', () => {
    expect(rangoAlReves({ desde: '2026-05-02', hasta: '2026-05-01' })).toBe(true);
    expect(rangoAlReves({ desde: '2026-05-01', hasta: '' })).toBe(false);
  });
});
