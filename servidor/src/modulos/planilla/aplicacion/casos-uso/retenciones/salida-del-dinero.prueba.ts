import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { medioDelPago, type SolicitudDePagoDeRetencion } from './salida-del-dinero.js';

const operador = {} as Operador;
const bancos = (activo: boolean) =>
  ({ bancos: { estaActivo: vi.fn().mockResolvedValue(activo) } }) as unknown as Parameters<typeof medioDelPago>[0];

const EFECTIVO: SolicitudDePagoDeRetencion = {
  lineaIds: ['linea'],
  forma: 'sin_banco',
  medioReal: 'efectivo',
  pagador: 'La administración',
};
const TRANSFERENCIA: SolicitudDePagoDeRetencion = { lineaIds: ['linea'], forma: 'transferencia' };

describe('el medio por el que sale lo retenido', () => {
  it('sin banco solo con Bancos apagado, y dice cómo y quién lo entregó', async () => {
    await expect(medioDelPago(bancos(false), operador, EFECTIVO)).resolves.toMatchObject({
      medioReal: 'efectivo',
      pagador: 'La administración',
    });
    await expect(medioDelPago(bancos(true), operador, EFECTIVO)).rejects.toMatchObject({
      codigo: 'pago_sin_banco_con_bancos_activo',
    });
  });

  it('una transferencia exige Bancos y la cuenta', async () => {
    await expect(medioDelPago(bancos(false), operador, TRANSFERENCIA)).rejects.toThrow();
    await expect(medioDelPago(bancos(true), operador, TRANSFERENCIA)).rejects.toMatchObject({
      codigo: 'pago_de_retencion_invalido',
    });
    await expect(
      medioDelPago(bancos(true), operador, { ...TRANSFERENCIA, cuentaBancariaId: 'cuenta' }),
    ).resolves.toMatchObject({ forma: 'transferencia', medioReal: null });
  });

  it('sin banco pide el medio', async () => {
    await expect(medioDelPago(bancos(false), operador, { ...EFECTIVO, medioReal: null })).rejects.toThrow(
      /cómo se entregó/,
    );
  });
});
