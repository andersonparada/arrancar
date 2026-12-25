import { describe, expect, it } from 'vitest';
import type { PersonaDeLaCuotaMinima } from '../../servicios/declaraciones.tipos';
import { boletaEstimada, difiereDelEstimado, montoAPagar, personasQueImportan, textosDeRevision } from './cuota-minima';

const declaracion = { total: '868.30', ajusteEstimado: '365.60' };

describe('la boleta del portal contra el estimado', () => {
  it('suma las cuotas y el ajuste estimado', () => {
    expect(boletaEstimada(declaracion)).toBe('1233.90');
    expect(boletaEstimada({ total: null, ajusteEstimado: null })).toBeNull();
  });

  it('pide motivo solo si lo escrito, sin recargos, no coincide', () => {
    expect(difiereDelEstimado(declaracion, { totalDeLaBoleta: '1238.90', recargos: '5' })).toBe(false);
    expect(difiereDelEstimado(declaracion, { totalDeLaBoleta: '1328.56', recargos: '' })).toBe(true);
    expect(difiereDelEstimado(declaracion, { totalDeLaBoleta: '', recargos: '' })).toBe(false);
  });

  it('paga la boleta con los recargos que se confirman', () => {
    const presentada = { total: '1328.56', totalDeLaBoleta: '1328.56', recargos: '0.00' };
    expect(montoAPagar(presentada, '5')).toBe('1333.56');
    expect(montoAPagar({ ...presentada, totalDeLaBoleta: null }, '')).toBe('1328.56');
  });

  it('lista solo a quien tiene ajuste o algo que revisar', () => {
    const persona = (ajuste: string, revisar: PersonaDeLaCuotaMinima['revisar'] = []) =>
      ({ ajuste, revisar }) as PersonaDeLaCuotaMinima;
    expect(
      personasQueImportan([persona('0.00'), persona('3.00'), persona('0.00', ['sin_circunscripcion'])]),
    ).toHaveLength(2);
  });

  it('con suspensión en el mes avisa que el estimado puede salir más alto de lo debido', () => {
    expect(textosDeRevision({ revisar: ['suspension_en_el_mes'] })[0]).toContain('más alto de lo debido');
  });
});
