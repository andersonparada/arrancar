import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Conciliacion } from './conciliacion.js';

const empresa = Identificador.desde<'Empresa'>('00000000-0000-4000-8000-0000000000aa');
const CUENTA = '00000000-0000-4000-8000-000000000001';
const CORTE = { id: '00000000-0000-4000-8000-0000000000c1', fechaDeCorte: '2026-02-14', saldoAlCorte: '2500.50' };

describe('Conciliacion de una tarjeta de crédito', () => {
  it('su período termina en la fecha de corte y su mes es el de esa fecha', () => {
    const conciliacion = Conciliacion.crearDeCorte(empresa, CUENTA, CORTE);

    expect(conciliacion.instantanea()).toMatchObject({ anio: 2026, mes: 2, hasta: '2026-02-14', corteId: CORTE.id });
    expect(conciliacion.finDelPeriodo()).toBe('2026-02-14');
    expect(conciliacion.esDeTarjeta).toBe(true);
  });

  it('el saldo del estado de cuenta viene del corte con el signo de los libros', () => {
    const conciliacion = Conciliacion.crearDeCorte(empresa, CUENTA, CORTE);

    expect(conciliacion.instantanea().saldoEstadoDeCuenta).toBe('-2500.50');
  });

  it('al transcribir de nuevo el saldo del emisor, se guarda con el signo de los libros', () => {
    const conciliacion = Conciliacion.crearDeCorte(empresa, CUENTA, CORTE);

    conciliacion.transcribirSaldo('2400.00');

    expect(conciliacion.instantanea().saldoEstadoDeCuenta).toBe('-2400.00');
  });

  it('un saldo a favor del emisor (negativo) queda positivo en los libros', () => {
    const conciliacion = Conciliacion.crearDeCorte(empresa, CUENTA, { ...CORTE, saldoAlCorte: '-80.00' });

    expect(conciliacion.instantanea().saldoEstadoDeCuenta).toBe('80.00');
  });

  it('en una cuenta común el período termina el último día del mes y no guarda corte', () => {
    const conciliacion = Conciliacion.crear(empresa, { cuentaBancariaId: CUENTA, anio: 2026, mes: 2 });

    expect(conciliacion.instantanea()).toMatchObject({ hasta: '2026-02-28', corteId: null });
    expect(conciliacion.esDeTarjeta).toBe(false);
  });
});
