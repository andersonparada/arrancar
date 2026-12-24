import { describe, expect, it } from 'vitest';
import { estadoEnTexto } from './movimientos.columnas.js';
import { aFilasExportadasDeSaldos } from './saldos-por-cuenta.columnas.js';
import type { ReporteDeSaldosPorCuentaDto } from '../aplicacion/dto/saldos-por-cuenta.dto.js';

describe('estadoEnTexto (Excel de Movimientos)', () => {
  const normal = { anuladoEn: null, revertidoEn: null, revierteAId: null };

  it('dice lo mismo que la pantalla', () => {
    expect(estadoEnTexto({ ...normal, anuladoEn: '2026-01-01' })).toBe('Anulado');
    expect(estadoEnTexto({ ...normal, revertidoEn: '2026-01-01' })).toBe('Revertido');
    expect(estadoEnTexto({ ...normal, revierteAId: 'x' })).toBe('Reversión');
  });

  it('un movimiento vigente queda vacío', () => {
    expect(estadoEnTexto(normal)).toBeNull();
  });
});

describe('aFilasExportadasDeSaldos', () => {
  const total = { cantidadDeCuentas: 1, saldoEnLibros: '10.00', chequesPosfechados: '0.00', disponible: '10.00' };
  const sinCuentas = { ...total, cantidadDeCuentas: 0 };
  const quetzales = {
    moneda: 'GTQ',
    bancos: total,
    sobregiros: total,
    tarjetas: sinCuentas,
    tarjetasConSaldoAFavor: sinCuentas,
  };
  const reporte = {
    cuentas: [],
    porMoneda: [quetzales],
    nota: 'Una nota',
  } as unknown as ReporteDeSaldosPorCuentaDto;

  it('los totales no traen «Atrasada» y la nota no trae cifras', () => {
    const [totalBancos, , nota] = aFilasExportadasDeSaldos(reporte);

    expect(totalBancos).toMatchObject({ cuenta: 'Total Bancos', atrasada: null, saldoEnLibros: '10.00' });
    expect(nota).toMatchObject({
      cuenta: 'Nota',
      observacion: 'Una nota',
      saldoEnLibros: null,
      chequesPosfechados: null,
      disponible: null,
      atrasada: null,
    });
  });

  it('las monedas extranjeras llevan sus propios totales con la moneda en el nombre y en la columna', () => {
    const dolares = {
      moneda: 'USD',
      bancos: total,
      sobregiros: sinCuentas,
      tarjetas: sinCuentas,
      tarjetasConSaldoAFavor: sinCuentas,
    };
    const filas = aFilasExportadasDeSaldos({ ...reporte, porMoneda: [quetzales, dolares] });

    expect(filas.find((fila) => fila.cuenta === 'Total Bancos (USD)')).toMatchObject({ moneda: 'USD' });
    expect(filas.find((fila) => fila.cuenta === 'Total Sobregiros bancarios (USD)')).toBeUndefined();
    expect(filas.find((fila) => fila.cuenta === 'Total Bancos')).toMatchObject({ moneda: null });
  });

  it('una cuenta sin conciliar no exporta un saldo según el banco', () => {
    const sinMonto = { monto: '0.00' };
    const cuenta = {
      saldoSegunBanco: '0.00',
      ultimaConciliacion: null,
      chequesEnCirculacion: sinMonto,
      depositosEnTransito: sinMonto,
      debitosEnTransito: sinMonto,
      erroresDelBanco: sinMonto,
    };
    const conciliada = { ...cuenta, ultimaConciliacion: { anio: 2026, mes: 9 } };

    const [sin, con] = aFilasExportadasDeSaldos({ ...reporte, cuentas: [cuenta, conciliada] } as never);

    expect(sin).toMatchObject({ saldoSegunBanco: null, ultimaConciliacion: 'Sin conciliar todavía' });
    expect(con).toMatchObject({ saldoSegunBanco: '0.00', ultimaConciliacion: '09/2026' });
  });
});
