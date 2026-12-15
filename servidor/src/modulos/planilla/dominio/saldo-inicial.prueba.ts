import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { SaldoInicialInvalido } from './errores-de-saldo-inicial.js';
import { fechaDeCorteDe, SaldoInicial, type DatosDeSaldoInicial } from './saldo-inicial.js';

const ceros = (): DatosDeSaldoInicial => ({
  ordinarioDesdeDic: '0.00',
  ordinarioDesdeJul: '0.00',
  promedioUltimos6Meses: '0.00',
  diasDeVacacionesPendientes: '0.00',
  provisionAguinaldo: '0.00',
  provisionBono14: '0.00',
  provisionVacaciones: '0.00',
  provisionIndemnizacion: '0.00',
  isrRetenidoEnElAnio: '0.00',
  aguinaldoPagadoDelPeriodo: '0.00',
  bono14PagadoDelPeriodo: '0.00',
  promedioDiarioDeVacaciones: '0.00',
  aguinaldoPendientePeriodoAnterior: '0.00',
  bono14PendientePeriodoAnterior: '0.00',
});

const ubicacion = () => ({
  empresaId: Identificador.nuevo<'Empresa'>(),
  trabajadorId: 'trabajador',
  relacionId: 'relacion',
  localidadId: 'localidad',
  grupoDePagoId: null,
  fechaDeCorte: '2026-02-28',
});

describe('saldo inicial', () => {
  it('acepta todo en cero y los topes', () => {
    const saldo = SaldoInicial.crear(ubicacion(), { ...ceros(), diasDeVacacionesPendientes: '999.99' });

    expect(saldo.instantanea().diasDeVacacionesPendientes).toBe('999.99');
  });

  it.each([
    ['isrRetenidoEnElAnio', '-0.01'],
    ['bono14PendientePeriodoAnterior', '-5.00'],
    ['diasDeVacacionesPendientes', '1000.00'],
  ])('rechaza %s con %s', (campo, valor) => {
    expect(() => SaldoInicial.crear(ubicacion(), { ...ceros(), [campo]: valor })).toThrow(SaldoInicialInvalido);
  });

  it('cambiar los datos también revisa las reglas', () => {
    const saldo = SaldoInicial.crear(ubicacion(), ceros());

    expect(() => saldo.cambiarDatos({ ...ceros(), provisionVacaciones: '-1.00' })).toThrow(SaldoInicialInvalido);
  });

  it('el corte es el día anterior al inicio de la empresa', () => {
    expect(fechaDeCorteDe('2026-03-01')).toBe('2026-02-28');
    expect(fechaDeCorteDe('2027-01-01')).toBe('2026-12-31');
  });
});
