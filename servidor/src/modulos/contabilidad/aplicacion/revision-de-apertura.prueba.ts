import { describe, expect, it } from 'vitest';
import type { CuadreDeLaPuente } from '../dominio/apertura.js';
import { revisionDeLaApertura } from './revision-de-apertura.js';

const cuadre: CuadreDeLaPuente = {
  modulos: [
    { modulo: 'bancos', nombreDelModulo: 'Bancos', saldoNetoCentavos: 1_000_000, montosReservados: false },
    { modulo: 'planilla', nombreDelModulo: 'Planilla', saldoNetoCentavos: -300_000, montosReservados: true },
  ],
  deLosModulosCentavos: 700_000,
  delContadorCentavos: 0,
  diferenciaCentavos: -700_000,
  hayPartidaDelContador: true,
};

const revisar = () =>
  revisionDeLaApertura({
    fechaDeInicio: '2027-01-01',
    aperturas: [],
    cuadre,
    sinEnlace: [],
    fechaDeLaCargaSiDifiere: null,
  });

describe('la revisión de la apertura con un módulo que reserva sus montos', () => {
  it('no da la cifra de Planilla, pero el total contable de los módulos sigue', () => {
    const cifras = revisar().cifras;

    expect(cifras.map(({ clave }) => clave)).toContain('saldo_de_bancos');
    expect(cifras.map(({ clave }) => clave)).not.toContain('saldo_de_planilla');
    expect(cifras.find(({ clave }) => clave === 'saldos_de_los_modulos')?.valor).toBe('7000.00');
  });

  it('el mensaje de la puente deja el desglose de Planilla sin monto', () => {
    const mensaje = revisar().hallazgos.find(({ codigo }) => codigo === 'puente_de_apertura_no_cuadra')!.mensaje;

    expect(mensaje).toContain('Bancos Q 10000.00');
    expect(mensaje).toContain('Planilla (monto reservado)');
    expect(mensaje).not.toContain('3000.00');
  });
});
