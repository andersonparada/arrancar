import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { HorariosCortos } from '../../servicios/horarios-cortos.api';
import * as textos from './textos-del-horario';

const datos: HorariosCortos = {
  hoy: '2027-01-05',
  rigen: [{ diaDeLaSemana: 6, modo: 'corto', horas: '4.00', vigenteDesde: '2027-01-02', deLaCuadrilla: false }],
  horarios: [],
};

describe('los textos del horario corto', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice qué rige y, en la cuadrilla, que viene de la empresa', () => {
    const [empresa] = textos.lineasDeLoQueRige(datos, false);
    const [cuadrilla] = textos.lineasDeLoQueRige(datos, true);

    expect(empresa).toMatch(/^Sábado: 4 horas\. Cuenta el día completo\. Desde el 02\/01\/2027\.$/);
    expect(cuadrilla).toContain('Igual que la empresa.');
  });

  it('propone el sábado de 4 horas y solo manda horas si se termina antes', () => {
    const nuevo = textos.horarioNuevo('2027-01-05');

    expect(textos.aSolicitud(nuevo, null)).toMatchObject({ diaDeLaSemana: 6, horas: '4', cuadrillaId: null });
    expect(textos.aSolicitud({ ...nuevo, modo: 'todo_el_dia' }, 'c').horas).toBeNull();
    expect(textos.opcionesDeModo(false).map((o) => o.valor)).not.toContain('como_la_empresa');
  });

  it('avisa cuántos días ya anotados no cambian', () => {
    expect(textos.avisoDeAnotados(0)).toBeNull();
    expect(textos.avisoDeAnotados(3)).toBe('3 días ya anotados desde esa fecha no cambian.');
  });
});
