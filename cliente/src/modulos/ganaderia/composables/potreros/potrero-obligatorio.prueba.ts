import { describe, expect, it } from 'vitest';
import { ayudaDelPotrero, errorDePotrero, MENSAJE_DE_POTRERO, opcionesSegunObligatorio } from './potrero-obligatorio';

const SIN = { valor: null, texto: 'Sin potrero' };
const UNO = { valor: 'p1', texto: 'La Loma' };

describe('potrero obligatorio', () => {
  it('solo falta si la empresa lo pide y no se eligió', () => {
    expect(errorDePotrero(true, null)).toBe(MENSAJE_DE_POTRERO);
    expect(errorDePotrero(true, 'p1')).toBeUndefined();
    expect(errorDePotrero(false, null)).toBeUndefined();
  });

  it('cambia «Sin potrero» por la invitación a elegir', () => {
    expect(opcionesSegunObligatorio([SIN, UNO], true).map((o) => o.texto)).toEqual(['Elija un potrero', 'La Loma']);
    expect(opcionesSegunObligatorio([SIN, UNO], false)).toEqual([SIN, UNO]);
  });

  it('dice cómo salir del paso si la finca no tiene potreros', () => {
    expect(ayudaDelPotrero(true, true, [SIN])).toContain('créelos en Potreros');
    expect(ayudaDelPotrero(true, true, [SIN, UNO])).toBeUndefined();
    expect(ayudaDelPotrero(true, false, [SIN])).toBeUndefined();
    expect(ayudaDelPotrero(false, true, [SIN])).toBeUndefined();
  });
});
