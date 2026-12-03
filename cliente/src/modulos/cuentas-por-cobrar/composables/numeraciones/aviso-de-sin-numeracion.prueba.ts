import { describe, expect, it } from 'vitest';
import type { Numeracion } from '../../servicios/numeraciones.api';
import { avisoDeSinNumeracion } from './aviso-de-sin-numeracion';

const numeracion = (cambios: Partial<Numeracion>): Numeracion => ({
  id: 'n1',
  nombre: 'CV',
  documento: 'venta',
  formaId: 'f1',
  formaNombre: 'Mostrador',
  cajaId: null,
  cajaNombre: null,
  prefijo: 'CV',
  activa: true,
  proximoNumero: 1,
  vistaPrevia: 'CV-000001',
  ...cambios,
});

describe('avisoDeSinNumeracion', () => {
  it('avisa si la general es la única activa de su forma', () => {
    const general = numeracion({});
    expect(avisoDeSinNumeracion(general, [general])).toContain('Mostrador');
  });

  it('no avisa si hay otra general activa de la misma forma', () => {
    const general = numeracion({});
    const otra = numeracion({ id: 'n2' });
    expect(avisoDeSinNumeracion(general, [general, otra])).toBeNull();
  });

  it('avisa si la otra general está inactiva o es de otra forma', () => {
    const general = numeracion({});
    const otras = [numeracion({ id: 'n2', activa: false }), numeracion({ id: 'n3', formaId: 'f2' })];
    expect(avisoDeSinNumeracion(general, [general, ...otras])).not.toBeNull();
  });

  it('para una de caja sin general avisa con la caja', () => {
    const deCaja = numeracion({ cajaId: 'c1', cajaNombre: 'Caja 1' });
    expect(avisoDeSinNumeracion(deCaja, [deCaja])).toBe('No se podrá vender con la forma Mostrador en la caja Caja 1.');
  });

  it('para una de caja con general activa no avisa', () => {
    const deCaja = numeracion({ cajaId: 'c1', cajaNombre: 'Caja 1' });
    expect(avisoDeSinNumeracion(deCaja, [deCaja, numeracion({ id: 'n2' })])).toBeNull();
  });

  it('no avisa si ya estaba inactiva ni para recibos', () => {
    const inactiva = numeracion({ activa: false });
    const recibo = numeracion({ documento: 'recibo_de_pago' });
    expect(avisoDeSinNumeracion(inactiva, [inactiva])).toBeNull();
    expect(avisoDeSinNumeracion(recibo, [recibo])).toBeNull();
  });
});
