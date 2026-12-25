import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { avisoSinTercero, destinoDeSinTercero, nombreDelSaldo } from './auxiliar-sin-tercero';

const sinTercero = (cambios: Record<string, string> = {}) => ({
  saldoAnterior: '0.00',
  debe: '0.00',
  haber: '134400.00',
  saldoFinal: '-134400.00',
  movimientos: [],
  movimientosOmitidos: false,
  porAsignar: true,
  ...cambios,
});
const reporte = (cambios: Record<string, string> = {}, pideTercero = true) => ({
  pideTercero,
  sinTercero: sinTercero(cambios),
});

beforeEach(() => setActivePinia(createPinia()));

describe('lo que el auxiliar no puede asignar', () => {
  it('avisa con el monto y llama «asignado» al saldo de cada tercero', () => {
    expect(avisoSinTercero(reporte())).toMatch(/Q\s134,400\.00 al Haber/);
    expect(nombreDelSaldo(reporte())).toBe('Saldo asignado');
  });

  it('nombra el Debe y el Haber por separado, aunque se anulen', () => {
    const aviso = avisoSinTercero(reporte({ debe: '500.00', haber: '500.00' }));

    expect(aviso).toMatch(/Q\s500\.00 al Debe y Q\s500\.00 al Haber/);
  });

  it('dice que lo anterior se anula entre sí cuando el saldo quedó en cero', () => {
    expect(avisoSinTercero(reporte({ haber: '0.00' }))).toMatch(/Debe y Haber que se anulan entre sí/);
  });

  it('cuenta lo anterior al rango', () => {
    const solo = avisoSinTercero(reporte({ haber: '0.00', saldoAnterior: '-90.00' }));
    const ambos = avisoSinTercero(reporte({ saldoAnterior: '90.00' }));

    expect(solo).toMatch(/anteriores a este rango, con un saldo de Q\s90\.00 al Haber/);
    expect(ambos).toMatch(/más un saldo anterior de Q\s90\.00 al Debe/);
  });

  it('lo que venía de antes y se saldó en el rango se ve sin aviso', () => {
    const saldado = {
      pideTercero: true,
      sinTercero: { ...sinTercero({ saldoAnterior: '-40.00' }), porAsignar: false },
    };

    expect(avisoSinTercero(saldado)).toBeNull();
    expect(nombreDelSaldo(saldado)).toBe('Saldo final');
  });

  it('el enlace a Bancos lleva las fechas del rango, o desde siempre si algo viene de antes', () => {
    const rango = { desde: '2026-03-01', hasta: '2026-03-31' };

    expect(destinoDeSinTercero({ saldoAnterior: '0.00' }, rango).query).toEqual(rango);
    expect(destinoDeSinTercero({ saldoAnterior: '-90.00' }, rango).query).toEqual({ ...rango, desde: '' });
  });

  it('una cuenta que no pide tercero, o sin nada sin asignar, no avisa', () => {
    expect(avisoSinTercero(reporte({}, false))).toBeNull();
    expect(nombreDelSaldo({ pideTercero: true, sinTercero: null })).toBe('Saldo final');
  });
});
