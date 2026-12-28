import { describe, expect, it } from 'vitest';
import { sobraElRecargo } from './recargos-en-dia-comun.js';

const OCHO_HORAS = { horas: 800, jornada: 800, conDiaComun: false, conSueldo: false };

describe('el recargo que sobra', () => {
  it('en un día común, todo', () => {
    expect(sobraElRecargo('no', OCHO_HORAS)).toBe(true);
  });

  it('en asueto o descanso, nada', () => {
    expect(sobraElRecargo('si', OCHO_HORAS)).toBe(false);
  });

  it('en medio asueto, el día entero sin la mañana anotada; la tarde sola o con la mañana, no', () => {
    expect(sobraElRecargo('mas_de_medio_dia', OCHO_HORAS)).toBe(true);
    expect(sobraElRecargo('mas_de_medio_dia', { ...OCHO_HORAS, horas: 400 })).toBe(false);
    expect(sobraElRecargo('mas_de_medio_dia', { ...OCHO_HORAS, conDiaComun: true })).toBe(false);
  });

  it('a quien cobra sueldo, en medio asueto, solo la jornada entera: cinco horas pudieron ser de la tarde', () => {
    const conSueldo = { ...OCHO_HORAS, conSueldo: true };
    expect(sobraElRecargo('mas_de_medio_dia', conSueldo)).toBe(true);
    expect(sobraElRecargo('mas_de_medio_dia', { ...conSueldo, horas: 500 })).toBe(false);
  });
});
