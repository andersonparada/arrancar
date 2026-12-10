import { describe, expect, it } from 'vitest';
import { avisosDeAplicacion } from './avisos-de-aplicacion.js';

describe('avisosDeAplicacion', () => {
  it('dice hasta cuándo no se cosecha', () => {
    const avisos = avisosDeAplicacion({ carenciaHasta: '2027-01-14', insumos: [] });

    expect(avisos).toEqual([{ codigo: 'carencia', mensaje: 'No cosechar antes del 14/01/2027.' }]);
  });

  it('avisa del insumo cuya dosis pasa la recomendada, y de ninguno más', () => {
    const avisos = avisosDeAplicacion({
      carenciaHasta: null,
      insumos: [
        { nombre: 'Glifosato', dosisPorHectarea: '3.5000', dosisRecomendada: '2.0000' },
        { nombre: 'Urea', dosisPorHectarea: '2.0000', dosisRecomendada: '2' },
        { nombre: 'Cal', dosisPorHectarea: null, dosisRecomendada: '1' },
        { nombre: 'Zinc', dosisPorHectarea: '1', dosisRecomendada: null },
      ],
    });

    expect(avisos.map((aviso) => aviso.codigo)).toEqual(['dosis_mayor_que_la_recomendada']);
    expect(avisos[0]?.mensaje).toContain('Glifosato');
  });

  it('sin carencia ni exceso no hay avisos', () => {
    expect(avisosDeAplicacion({ carenciaHasta: null, insumos: [] })).toEqual([]);
  });
});
