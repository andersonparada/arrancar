import { beforeEach, describe, expect, it } from 'vitest';
import { SaldoInsuficiente } from '../../../dominio/errores.js';
import { RequiereAprobacion } from '../../errores-de-aprobaciones.js';
import { InteresesNoAplicanATarjeta } from '../../../dominio/errores-de-tarjeta.js';
import {
  CONCEPTO_DE_CARGO_DEL_BANCO,
  CONCEPTO_DE_DEBITO,
  CONCEPTO_DE_INTERESES,
} from '../../../pruebas/conceptos-de-prueba.js';
import { CODIGO_DE_LIMITE_DE_TARJETA } from '../../aviso-de-limite-de-tarjeta.js';
import { CUENTA, armarEntorno, nota, operador } from './soporte-de-pruebas-de-movimientos.js';

let casos: ReturnType<typeof armarEntorno>;

/** La cuenta de la prueba es una tarjeta de crédito con límite de 1,000.00 (sin sobregiro permitido). */
beforeEach(() => {
  casos = armarEntorno({ reglasDeAprobacion: { notasDeDebito: true } });
  casos.registros.tarjetas.set(CUENTA, '1000.00');
});

const cargo = (monto: string, cambios = {}) =>
  nota({ tipo: 'debito', monto, beneficiario: 'Comercio', conceptoId: CONCEPTO_DE_DEBITO, ...cambios });

describe('los cargos y abonos de una tarjeta de crédito', () => {
  it('el saldo queda negativo (lo que se debe) sin tropezar con el sobregiro', async () => {
    await casos.crear.ejecutar(operador, cargo('300.00'));

    expect(await casos.registros.saldoDe(CUENTA)).toBe('-300.00');
  });

  it('una cuenta monetaria con las mismas condiciones sí rechaza el sobregiro', async () => {
    const sinTarjeta = armarEntorno();

    await expect(sinTarjeta.crear.ejecutar(operador, cargo('300.00'))).rejects.toThrow(SaldoInsuficiente);
  });

  it('un cargo que pasa el límite avisa pero se registra', async () => {
    await casos.crear.ejecutar(operador, cargo('800.00'));

    const registrado = await casos.crear.ejecutar(operador, cargo('300.00', { fecha: '2026-01-16' }));

    expect(registrado.avisos).toEqual([expect.objectContaining({ codigo: CODIGO_DE_LIMITE_DE_TARJETA })]);
    expect(registrado.avisos?.[0]?.mensaje).toContain('Q 1,000.00');
    expect(await casos.registros.saldoDe(CUENTA)).toBe('-1100.00');
  });

  it('un cargo que no pasa el límite no trae avisos', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo('1000.00'));

    expect(registrado.avisos).toBeUndefined();
  });

  it('un abono no avisa aunque la tarjeta siga pasada del límite', async () => {
    await casos.crear.ejecutar(operador, cargo('1500.00'));

    const abono = await casos.crear.ejecutar(operador, nota({ tipo: 'credito', monto: '100.00' }));

    expect(abono.avisos).toBeUndefined();
  });

  it('los cargos de una tarjeta no piden aprobación, aunque una cuenta monetaria sí la pediría', async () => {
    const registrado = await casos.crear.ejecutar(operador, cargo('500.00'));
    casos.registros.tarjetas.clear();

    expect(registrado.tipo).toBe('debito');
    await expect(casos.crear.ejecutar(operador, cargo('50.00', { fecha: '2026-01-16' }))).rejects.toThrow(
      RequiereAprobacion,
    );
  });

  it('el interés con ISR retenido no aplica a una tarjeta', async () => {
    const intereses = nota({
      tipo: 'credito',
      conceptoId: CONCEPTO_DE_INTERESES,
      monto: '90.00',
      interesBruto: '100.00',
      isrRetenido: '10.00',
    });

    await expect(casos.crear.ejecutar(operador, intereses)).rejects.toThrow(InteresesNoAplicanATarjeta);
  });

  it('un cargo del emisor (intereses, comisiones) se registra con su concepto', async () => {
    const registrado = await casos.crear.ejecutar(
      operador,
      cargo('25.00', { conceptoId: CONCEPTO_DE_CARGO_DEL_BANCO }),
    );

    expect(registrado.monto).toBe('25.00');
  });

  it('al corregir una nota sin sobregiro tampoco se revisa el saldo', async () => {
    const creada = await casos.crear.ejecutar(operador, cargo('100.00'));

    const corregida = await casos.actualizar.ejecutar(operador, {
      movimientoId: creada.id,
      solicitud: cargo('400.00'),
      esSaldoInicial: false,
    });

    expect(corregida.monto).toBe('400.00');
  });
});
