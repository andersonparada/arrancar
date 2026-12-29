import { describe, expect, it } from 'vitest';
import { partidaDesdeLaDireccion, rutaDeLaPartidaDeApertura } from './partida-desde-la-direccion';

describe('la partida que se abre desde Inicio', () => {
  it('trae el tipo Apertura y la fecha de inicio', () => {
    const { query } = rutaDeLaPartidaDeApertura('2026-11-01');

    expect(partidaDesdeLaDireccion('2026-12-25', query)).toMatchObject({ tipo: 'apertura', fecha: '2026-11-01' });
  });

  it('sin pedirlo, o con una fecha que no existe, no cambia lo de siempre', () => {
    expect(partidaDesdeLaDireccion('2026-12-25', {})).toMatchObject({ tipo: 'diario', fecha: '2026-12-25' });
    expect(partidaDesdeLaDireccion('2026-12-25', { tipo: 'apertura', fecha: '2026-02-30' }).fecha).toBe('2026-12-25');
  });

  it('el ajuste del impuesto del 31 de diciembre abre en el período de cierre', () => {
    const consulta = { tipo: 'ajuste', fecha: '2027-12-31' };

    expect(partidaDesdeLaDireccion('2028-02-10', consulta)).toMatchObject({ tipo: 'ajuste', periodo13: true });
  });
});
