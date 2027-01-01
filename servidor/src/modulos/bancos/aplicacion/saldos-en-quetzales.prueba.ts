import { describe, expect, it } from 'vitest';
import { saldosEnQuetzales, type SaldoConMoneda } from './saldos-en-quetzales.js';

const cuenta = (moneda: string, saldo: number, costo = saldo): SaldoConMoneda => ({
  cuentaBancariaId: moneda,
  nombre: moneda,
  moneda,
  saldoCentavos: saldo,
  saldoEnQuetzalesCentavos: costo,
});

describe('saldos en quetzales', () => {
  const tipoDe = async (moneda: string) => (moneda === 'USD' ? '7.7' : null);

  it('convierte la moneda extranjera al tipo de hoy, también el sobregiro', async () => {
    const cuentas = [cuenta('GTQ', 2_000_000), cuenta('USD', 1_000_000, 7_500_000), cuenta('USD', -100_000, -750_000)];

    expect((await saldosEnQuetzales(cuentas, tipoDe)).map(({ centavos }) => centavos)).toEqual([
      2_000_000, 7_700_000, -770_000,
    ]);
  });

  it('sin ningún tipo de la moneda queda lo que costó', async () => {
    expect(await saldosEnQuetzales([cuenta('EUR', 1000, 8500)], tipoDe)).toEqual([{ nombre: 'EUR', centavos: 8500 }]);
  });
});
