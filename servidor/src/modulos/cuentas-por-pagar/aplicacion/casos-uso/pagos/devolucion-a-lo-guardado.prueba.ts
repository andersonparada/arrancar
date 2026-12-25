import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { PagoConLineas } from '../../../dominio/pago-con-lineas.js';
import { DevolucionALoGuardado } from './devolucion-a-lo-guardado.js';

const HOY = '2026-12-15';
const operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u' } as Operador;
const pago = (delDineroGuardado: boolean) => ({ id: 'p', montoCentavos: 500, delDineroGuardado }) as PagoConLineas;

function preparar(disponible: boolean) {
  const dineroGuardado = { estaDisponible: vi.fn(async () => disponible), sacar: vi.fn(), devolver: vi.fn() };
  const devolucion = new DevolucionALoGuardado({ dineroGuardado, reloj: new RelojFijo(HOY) });
  return { dineroGuardado, devolucion };
}

describe('devolver al dinero guardado al anular', () => {
  it('sin el módulo que lo guarda no deja anular', async () => {
    const { devolucion } = preparar(false);

    await expect(devolucion.exigirPosible(operador, pago(true), undefined)).rejects.toMatchObject({
      codigo: 'anulacion_sin_dinero_guardado',
    });
  });

  it('no estorba a los pagos que no salieron de ahí', async () => {
    const { dineroGuardado, devolucion } = preparar(false);

    await devolucion.exigirPosible(operador, pago(false), '2026-01-01');
    await devolucion.devolver(operador, pago(false), 'Error');

    expect(dineroGuardado.devolver).not.toHaveBeenCalled();
  });

  it('con la fecha de hoy ordena devolver exactamente lo pagado', async () => {
    const { dineroGuardado, devolucion } = preparar(true);

    await devolucion.exigirPosible(operador, pago(true), HOY);
    await devolucion.devolver(operador, pago(true), 'Error');

    expect(dineroGuardado.devolver).toHaveBeenCalledWith(operador, {
      pagoDeProveedorId: 'p',
      montoCentavos: 500,
      motivo: 'Error',
    });
  });
});
