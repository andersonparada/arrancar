import { describe, expect, it } from 'vitest';
import type { CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';
import {
  datosDeCorte,
  edicionDeCorte,
  estadoDelCorte,
  fechaDeCortePropuesta,
  fechaLimiteAlCambiarElCorte,
  fechaLimitePropuesta,
  sumarDias,
} from './edicion-de-corte';

const corte: CorteDeTarjeta = {
  id: 'c1',
  cuentaBancariaId: 'k1',
  fechaDeCorte: '2026-01-15',
  fechaLimiteDePago: '2026-02-04',
  saldoAlCorte: '4500.00',
  pagoMinimo: '450.00',
  pagoDeContado: null,
  observaciones: null,
  conciliacionId: null,
};

describe('sumarDias', () => {
  it('cruza el fin de mes y de año', () => {
    expect(sumarDias('2026-01-15', 20)).toBe('2026-02-04');
    expect(sumarDias('2026-12-20', 20)).toBe('2027-01-09');
  });

  it('respeta el año bisiesto', () => {
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('devuelve vacío con una fecha incompleta', () => {
    expect(sumarDias('2026-01', 5)).toBe('');
  });
});

describe('fechaLimitePropuesta', () => {
  it('suma los días para pagar de la tarjeta', () => {
    expect(fechaLimitePropuesta('2026-01-15', 20)).toBe('2026-02-04');
  });

  it('no propone nada sin días para pagar', () => {
    expect(fechaLimitePropuesta('2026-01-15', null)).toBe('');
    expect(fechaLimitePropuesta('2026-01-15', undefined)).toBe('');
  });
});

describe('fechaDeCortePropuesta', () => {
  it('es el mismo día del mes siguiente', () => {
    expect(fechaDeCortePropuesta('2026-01-15', 15)).toBe('2026-02-15');
  });

  it('usa el último día cuando el mes es más corto', () => {
    expect(fechaDeCortePropuesta('2026-01-31', 31)).toBe('2026-02-28');
    expect(fechaDeCortePropuesta('2028-01-31', 31)).toBe('2028-02-29');
  });

  it('pasa de diciembre a enero del año siguiente', () => {
    expect(fechaDeCortePropuesta('2026-12-15', 15)).toBe('2027-01-15');
  });

  it('queda vacía sin corte anterior o sin día de corte', () => {
    expect(fechaDeCortePropuesta(null, 15)).toBe('');
    expect(fechaDeCortePropuesta('2026-01-15', null)).toBe('');
  });
});

describe('fechaLimiteAlCambiarElCorte', () => {
  it('sigue a la propuesta mientras nadie la cambió', () => {
    const edicion = { fechaDeCorte: '2026-02-15', fechaLimiteDePago: '2026-02-04' };
    expect(fechaLimiteAlCambiarElCorte(edicion, '2026-01-15', 20)).toBe('2026-03-07');
  });

  it('se propone cuando estaba vacía', () => {
    const edicion = { fechaDeCorte: '2026-02-15', fechaLimiteDePago: '' };
    expect(fechaLimiteAlCambiarElCorte(edicion, '', 20)).toBe('2026-03-07');
  });

  it('respeta la que el usuario escribió', () => {
    const edicion = { fechaDeCorte: '2026-02-15', fechaLimiteDePago: '2026-03-10' };
    expect(fechaLimiteAlCambiarElCorte(edicion, '2026-01-15', 20)).toBe('2026-03-10');
  });
});

describe('edicionDeCorte y datosDeCorte', () => {
  it('un corte nuevo trae las fechas propuestas', () => {
    const edicion = edicionDeCorte(undefined, { fechaDeCorte: '2026-02-15', diasParaPagar: 20 });
    expect(edicion).toMatchObject({ id: null, fechaDeCorte: '2026-02-15', fechaLimiteDePago: '2026-03-07' });
  });

  it('al corregir trae lo guardado y no vuelve a proponer', () => {
    const edicion = edicionDeCorte(corte, { fechaDeCorte: '2030-01-01', diasParaPagar: 99 });
    expect(edicion).toMatchObject({ id: 'c1', fechaDeCorte: '2026-01-15', fechaLimiteDePago: '2026-02-04' });
    expect(edicion.pagoDeContado).toBe('');
  });

  it('manda lo opcional vacío como null y el saldo como texto', () => {
    expect(datosDeCorte(edicionDeCorte(corte))).toEqual({
      fechaDeCorte: '2026-01-15',
      fechaLimiteDePago: '2026-02-04',
      saldoAlCorte: '4500.00',
      pagoMinimo: '450.00',
      pagoDeContado: null,
      observaciones: null,
    });
  });
});

describe('estadoDelCorte', () => {
  it('distingue el que ya tiene conciliación, el que toca y el que espera', () => {
    expect(estadoDelCorte({ id: 'a', conciliacionId: 'x' }, 'a')).toBe('Con conciliación');
    expect(estadoDelCorte({ id: 'a', conciliacionId: null }, 'a')).toBe('Toca conciliar');
    expect(estadoDelCorte({ id: 'b', conciliacionId: null }, 'a')).toBe('Sin conciliar');
    expect(estadoDelCorte({ id: 'b', conciliacionId: null }, null)).toBe('Sin conciliar');
  });
});
