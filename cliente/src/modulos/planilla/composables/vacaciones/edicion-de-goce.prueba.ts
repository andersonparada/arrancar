import { describe, expect, it } from 'vitest';
import type { GoceCalculado } from '../../servicios/vacaciones.api';
import {
  admiteLaPropuesta,
  ayudaDeObservaciones,
  diasPropuestos,
  goceCerrado,
  ofreceSabadoLibre,
  sePuedeCalcular,
  solicitudDeGoce,
} from './edicion-de-goce';

const edicion = { ...goceCerrado(), trabajadorId: 't', primerDia: '2027-03-01', diasHabiles: ' 15 ' };
const goce = (cambios: Partial<GoceCalculado> = {}) =>
  ({ parte: 1, regreso: '2027-03-08', dias: [{ fecha: '2027-03-06', tipo: 'habil' }], ...cambios }) as GoceCalculado;

describe('registrar un goce', () => {
  it('propone lo pendiente hasta un año, en medios días', () => {
    expect(diasPropuestos('27.00')).toBe('15');
    expect(diasPropuestos('6.75')).toBe('6.5');
    expect(diasPropuestos('0.00')).toBe('');
    expect(diasPropuestos(null)).toBe('');
  });

  it('pide la cuenta solo con persona, fecha y días', () => {
    expect(sePuedeCalcular(edicion)).toBe(true);
    expect(sePuedeCalcular({ ...edicion, trabajadorId: null })).toBe(false);
    expect(sePuedeCalcular({ ...edicion, primerDia: '' })).toBe(false);
    expect(sePuedeCalcular({ ...edicion, diasHabiles: '0' })).toBe(false);
  });

  it('no propone los días de otra persona ni pisa los escritos', () => {
    expect(admiteLaPropuesta(edicion, { ...edicion })).toBe(true);
    expect(admiteLaPropuesta({ ...edicion, trabajadorId: 'otra' }, edicion)).toBe(false);
    expect(admiteLaPropuesta({ ...edicion, primerDia: '2027-04-01' }, edicion)).toBe(false);
    expect(admiteLaPropuesta({ ...edicion, diasEscritos: true }, edicion)).toBe(false);
  });

  it('manda los datos limpios', () => {
    expect(solicitudDeGoce(edicion)).toMatchObject({ diasHabiles: '15', observaciones: null, pago: 'planilla' });
  });

  it('ofrece el sábado libre si la cuenta le gastó uno o lo hace regresar un sábado', () => {
    expect(ofreceSabadoLibre(edicion, goce())).toBe(true);
    expect(ofreceSabadoLibre(edicion, goce({ dias: [{ fecha: '2027-03-06', tipo: 'descanso' }] }))).toBe(false);
    expect(ofreceSabadoLibre(edicion, goce({ dias: [], regreso: '2027-03-06' }))).toBe(true);
    expect(ofreceSabadoLibre({ ...edicion, sabadoNoSeTrabaja: true }, null)).toBe(true);
  });

  it('dice cuándo hay que escribir observaciones', () => {
    expect(ayudaDeObservaciones(edicion, goce())).toBe('Opcional.');
    expect(ayudaDeObservaciones(edicion, goce({ parte: 2 }))).toContain('parten');
    expect(ayudaDeObservaciones({ ...edicion, pago: 'ya_pagado' }, null)).toContain('cuándo');
  });
});
