import { describe, expect, it } from 'vitest';
import type { DatosCuentaBancaria, CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import { datosDeCuentaBancaria, edicionDe } from './edicion-de-cuenta-bancaria';

const datos: DatosCuentaBancaria = {
  nombre: 'Registro de prueba',
  bancoId: '00000000-0000-4000-8000-000000000001',
  numero: 'Registro de prueba',
  tipo: 'monetaria',
  limiteDeCredito: null,
  diaDeCorte: null,
  diasParaPagar: null,
  ultimos4: null,
  tarjetaPrincipalId: null,
  observaciones: 'Una nota de prueba.',
  moneda: 'GTQ',
  activo: true,
};
const cuentaBancaria: CuentaBancaria = { id: 'registro-1', ...datos, bancoNombre: null, saldo: '0.00' };
const tarjeta: CuentaBancaria = {
  ...cuentaBancaria,
  tipo: 'tarjeta_de_credito',
  limiteDeCredito: '25000.00',
  diaDeCorte: 15,
  diasParaPagar: 20,
  ultimos4: '4242',
};

describe('ventana de cuentas bancarias', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeCuentaBancaria(edicionDe(cuentaBancaria))).toEqual(datos);
    expect(edicionDe(cuentaBancaria).id).toBe(cuentaBancaria.id);
  });

  it('una cuenta nueva empieza en quetzales y la moneda elegida viaja al guardar', () => {
    expect(edicionDe().moneda).toBe('GTQ');
    expect(datosDeCuentaBancaria({ ...edicionDe(cuentaBancaria), moneda: 'USD' }).moneda).toBe('USD');
    expect(edicionDe({ ...cuentaBancaria, moneda: 'USD' }).moneda).toBe('USD');
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeCuentaBancaria(edicionDe())).toMatchObject({ observaciones: null });
  });

  it('una tarjeta manda su límite, corte, días y últimos 4 como números y texto', () => {
    expect(datosDeCuentaBancaria(edicionDe(tarjeta))).toMatchObject({
      limiteDeCredito: '25000.00',
      diaDeCorte: 15,
      diasParaPagar: 20,
      ultimos4: '4242',
    });
  });

  it('al dejar de ser tarjeta los datos de tarjeta escritos no se mandan', () => {
    const edicion = { ...edicionDe(tarjeta), tipo: 'monetaria' as const };
    expect(datosDeCuentaBancaria(edicion)).toMatchObject({
      limiteDeCredito: null,
      diaDeCorte: null,
      diasParaPagar: null,
      ultimos4: null,
      tarjetaPrincipalId: null,
    });
  });

  it('una tarjeta nueva o cambiada de tipo va en quetzales aunque se haya elegido otra moneda antes', () => {
    const nueva = { ...edicionDe(), tipo: 'tarjeta_de_credito' as const, moneda: 'USD' };
    expect(datosDeCuentaBancaria(nueva).moneda).toBe('GTQ');
    const cambiada = { ...edicionDe({ ...cuentaBancaria, moneda: 'USD' }), tipo: 'tarjeta_de_credito' as const };
    expect(datosDeCuentaBancaria(cambiada).moneda).toBe('GTQ');
  });

  it('una tarjeta existente conserva su moneda', () => {
    expect(datosDeCuentaBancaria(edicionDe({ ...tarjeta, moneda: 'USD' })).moneda).toBe('USD');
  });
});
