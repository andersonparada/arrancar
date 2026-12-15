import { describe, expect, it } from 'vitest';
import type { TotalDeSaldos, TotalesDeUnaMoneda } from '../../servicios/saldos-por-cuenta.api';
import { gruposDeTotales } from './totales-por-moneda';

const total = (cantidadDeCuentas: number): TotalDeSaldos => ({
  cantidadDeCuentas,
  saldoEnLibros: '0.00',
  chequesPosfechados: '0.00',
  disponible: '0.00',
});
const monedaConCuentas = (moneda: string, cuentas: number, tarjetas = 0): TotalesDeUnaMoneda => ({
  moneda,
  bancos: total(cuentas),
  sobregiros: total(0),
  tarjetas: total(tarjetas),
  tarjetasConSaldoAFavor: total(0),
});

describe('totales de saldos por moneda', () => {
  it('muestra Bancos y Sobregiros de cada moneda con cuentas, quetzales primero', () => {
    const resultado = gruposDeTotales([monedaConCuentas('GTQ', 2), monedaConCuentas('USD', 1)]);
    expect(resultado.map((m) => m.moneda)).toEqual(['GTQ', 'USD']);
    expect(resultado[0]!.grupos.map((g) => g.titulo)).toEqual(['Bancos', 'Sobregiros bancarios']);
  });

  it('omite las monedas sin cuentas y agrega las tarjetas solo si hay', () => {
    const resultado = gruposDeTotales([monedaConCuentas('GTQ', 0), monedaConCuentas('USD', 1, 1)]);
    expect(resultado.map((m) => m.moneda)).toEqual(['USD']);
    expect(resultado[0]!.grupos.map((g) => g.titulo)).toContain('Tarjetas de crédito');
  });

  it('sin cuentas en ninguna moneda deja los ceros de la primera', () => {
    const resultado = gruposDeTotales([monedaConCuentas('GTQ', 0), monedaConCuentas('USD', 0)]);
    expect(resultado.map((m) => m.moneda)).toEqual(['GTQ']);
    expect(gruposDeTotales([])).toEqual([]);
  });
});
