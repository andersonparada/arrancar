import { describe, expect, it } from 'vitest';
import { contratoDelPuesto, conTipoDeContrato, pideFechaDeFin, relacionNueva } from './edicion-de-relacion';

describe('edición de la relación', () => {
  it('lo permanente es indefinido y lo de temporada, a plazo fijo', () => {
    expect(contratoDelPuesto({ naturalezaDeLaLabor: 'temporal' })).toBe('plazo_fijo');
    expect(contratoDelPuesto({ naturalezaDeLaLabor: 'permanente' })).toBe('indefinido');
  });

  it('al pasar a plazo fijo empieza con fecha pactada', () => {
    expect(conTipoDeContrato(relacionNueva(), 'plazo_fijo').modalidadDelPlazo).toBe('fecha');
  });

  it('al volver a indefinido se limpia lo que ya no corresponde', () => {
    const aPlazo = { ...conTipoDeContrato(relacionNueva(), 'plazo_fijo'), fechaDeFinEstimada: '2027-01-31' };
    const vuelta = conTipoDeContrato(aPlazo, 'indefinido');
    expect(vuelta).toMatchObject({ modalidadDelPlazo: null, fechaDeFinEstimada: '', descripcionDelHecho: '' });
    expect(pideFechaDeFin(vuelta)).toBe(false);
    expect(pideFechaDeFin(aPlazo)).toBe(true);
  });
});
