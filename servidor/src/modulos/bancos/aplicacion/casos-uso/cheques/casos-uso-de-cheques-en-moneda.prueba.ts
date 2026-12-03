import { beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { MonedaDeLaCuentaDistinta, PosfechadoEnMonedaExtranjera } from '../../../dominio/errores-de-moneda.js';
import { CUENTA, armarEntorno, emisionDe } from './soporte-de-pruebas-de-cheques.js';
import { operador } from '../movimientos/soporte-de-pruebas-de-movimientos.js';

let casos: Awaited<ReturnType<typeof armarEntorno>>;

beforeEach(async () => {
  casos = await armarEntorno({ reloj: new RelojFijo('2026-02-01') });
});

const emision = (cambios: Record<string, unknown> = {}) => emisionDe(casos.chequeId, cambios);

describe('un cheque en una cuenta en quetzales', () => {
  it('queda con tipo 1 y su mismo monto, también si es posfechado', async () => {
    const cheque = await casos.emitir.ejecutar(operador, emision({ fecha: '2026-03-01' }));

    expect(cheque).toMatchObject({ moneda: 'GTQ', tipoDeCambio: '1', montoEnQuetzales: '100.00' });
  });
});

describe('un cheque en una cuenta en dólares', () => {
  beforeEach(() => casos.movimientos.monedas.set(CUENTA, 'USD'));

  it('guarda el tipo de la fecha del cheque y su equivalente en quetzales', async () => {
    const cheque = await casos.emitir.ejecutar(operador, emision({ fecha: '2026-02-01', monto: '200.00' }));

    expect(cheque).toMatchObject({
      moneda: 'USD',
      monto: '200.00',
      tipoDeCambio: '7.5',
      montoEnQuetzales: '1500.00',
      fechaDelTipoDeCambio: '2026-02-01',
    });
  });

  it('un cheque con fecha anterior a hoy usa el tipo de su fecha', async () => {
    const cheque = await casos.emitir.ejecutar(operador, emision({ fecha: '2026-01-20' }));

    expect(cheque.fechaDelTipoDeCambio).toBe('2026-01-20');
  });

  it('no se emite posfechado: el tipo de su fecha todavía no existe', async () => {
    await expect(casos.emitir.ejecutar(operador, emision({ fecha: '2026-02-02' }))).rejects.toThrow(
      PosfechadoEnMonedaExtranjera,
    );
  });

  it('la orden de otro módulo debe esperar la moneda de la cuenta', async () => {
    await expect(casos.emitir.ejecutar(operador, emision({ monedaEsperada: 'GTQ' }))).rejects.toThrow(
      MonedaDeLaCuentaDistinta,
    );
    const cheque = await casos.emitir.ejecutar(
      operador,
      emision({ monedaEsperada: 'USD', acordado: { montoEnQuetzalesCentavos: 77_000 } }),
    );
    expect(cheque).toMatchObject({ montoEnQuetzales: '770.00', tipoDeCambio: '7.7' });
  });
});
