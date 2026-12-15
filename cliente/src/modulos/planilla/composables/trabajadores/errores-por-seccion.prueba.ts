import { describe, expect, it } from 'vitest';
import { erroresDeSeccion, erroresSinCampo } from './errores-por-seccion';

describe('errores por sección', () => {
  it('deja solo los de la sección y sin su prefijo', () => {
    const errores = { 'trabajador.sexo': 'Elija el sexo.', 'condicion.puestoId': 'Elija el puesto.' };
    expect(erroresDeSeccion(errores, 'trabajador')).toEqual({ sexo: 'Elija el sexo.' });
  });

  it('junta los que no caen en un campo conocido para no perderlos', () => {
    const errores = { 'trabajador.sexo': 'Elija el sexo.', raro: 'Algo salió mal.' };
    expect(erroresSinCampo(errores, ['trabajador'])).toEqual(['Algo salió mal.']);
  });
});
