import { describe, expect, it } from 'vitest';
import { calcularConciliacion, type MovimientoParaConciliar } from './calculo-de-conciliacion.js';

const CARGO = 'cargo-en-cuotas';

function debito(
  datos: Partial<MovimientoParaConciliar> & Pick<MovimientoParaConciliar, 'monto'>,
): MovimientoParaConciliar {
  return {
    id: crypto.randomUUID(),
    tipo: 'debito',
    fecha: '2026-01-10',
    numeroDeCheque: null,
    beneficiario: null,
    referencia: null,
    marcado: false,
    deApertura: false,
    parteDeApertura: null,
    ...datos,
  };
}

const cuota = (numero: number, marcado: boolean) =>
  debito({ monto: '400.00', marcado, cuota: { cargoId: CARGO, numero, total: 3 } });

describe('calcularConciliacion de una tarjeta con cuotas', () => {
  const cargoEnCuotas = debito({ id: CARGO, monto: '1200.00' });
  const consumo = debito({ monto: '300.00', marcado: true });

  it('las cuotas sin marcar son «por facturar» y el saldo del emisor cuadra con el banco', () => {
    const cuotas = [cuota(1, true), cuota(2, false), cuota(3, false)];

    const resultado = calcularConciliacion({
      saldoInicialLibrosEnCentavos: 0,
      saldoInicialBancoEnCentavos: 0,
      movimientosDelMes: [cargoEnCuotas, consumo],
      candidatos: [consumo, ...cuotas],
      finDelMes: '2026-01-31',
    });

    expect(resultado.libros.saldoFinal).toBe('-1500.00');
    expect(resultado.partidas.cuotasPorFacturar.map((p) => p.cuota?.numero)).toEqual([2, 3]);
    expect(resultado.partidas.otrosDebitosEnTransito).toEqual([]);
    expect(resultado.banco.saldoFinal).toBe('-700.00');
    expect(resultado.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-700.00');
  });

  it('con las tres cuotas marcadas no queda nada por facturar', () => {
    const cuotas = [cuota(1, true), cuota(2, true), cuota(3, true)];

    const resultado = calcularConciliacion({
      saldoInicialLibrosEnCentavos: 0,
      saldoInicialBancoEnCentavos: 0,
      movimientosDelMes: [cargoEnCuotas, consumo],
      candidatos: [consumo, ...cuotas],
      finDelMes: '2026-01-31',
    });

    expect(resultado.partidas.cuotasPorFacturar).toEqual([]);
    expect(resultado.banco.saldoFinal).toBe('-1500.00');
    expect(resultado.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-1500.00');
  });

  it('un consumo que el emisor no cobró sigue como débito en tránsito, aparte de las cuotas', () => {
    const sinCobrar = debito({ monto: '50.00' });

    const resultado = calcularConciliacion({
      saldoInicialLibrosEnCentavos: 0,
      saldoInicialBancoEnCentavos: 0,
      movimientosDelMes: [cargoEnCuotas, sinCobrar],
      candidatos: [sinCobrar, cuota(1, false), cuota(2, false), cuota(3, false)],
      finDelMes: '2026-01-31',
    });

    expect(resultado.partidas.otrosDebitosEnTransito).toHaveLength(1);
    expect(resultado.partidas.cuotasPorFacturar).toHaveLength(3);
    expect(resultado.saldoQueDebeMostrarElEstadoDeCuenta).toBe('0.00');
  });
});
