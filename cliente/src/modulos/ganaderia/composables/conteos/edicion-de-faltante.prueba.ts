import { describe, expect, it } from 'vitest';
import { datosDelFaltante, faltanteNuevo, queFaltaDelFaltante } from './edicion-de-faltante';

describe('edición de un faltante', () => {
  it('pide elegir cómo se perdió', () => {
    expect(queFaltaDelFaltante(faltanteNuevo())).toContain('Elija');
    expect(datosDelFaltante('a1', faltanteNuevo())).toBeNull();
  });

  it('manda el detalle solo si se escribió', () => {
    expect(datosDelFaltante('a1', { tipo: 'robo', detalle: ' ', observaciones: '' })).toEqual({
      animalId: 'a1',
      tipo: 'robo',
      detalleDeCausa: null,
      observaciones: null,
    });
    expect(
      datosDelFaltante('a1', { tipo: 'extravio', detalle: 'Se salió del potrero', observaciones: '' }),
    ).toMatchObject({
      detalleDeCausa: 'Se salió del potrero',
    });
  });
});
