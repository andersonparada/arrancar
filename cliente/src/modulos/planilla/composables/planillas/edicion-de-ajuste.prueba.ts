import { describe, expect, it } from 'vitest';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';
import { ajusteDe, datosDeAjuste, lineasPorTipo, problemasDeAjuste } from './edicion-de-ajuste';

const linea = (id: string, tipo: LineaDeRecibo['tipo'], monto: string | null = '100.00') =>
  ({ id, tipo, monto }) as LineaDeRecibo;
const recibo = {
  id: 'r',
  nombreDelTrabajador: 'Ana',
  avisos: [],
  lineas: [linea('1', 'descuento'), linea('2', 'ingreso')],
} as Recibo;

describe('ajuste de una línea', () => {
  it('se abre con el monto actual ya escrito', () => {
    const edicion = ajusteDe(recibo, linea('2', 'ingreso', '250.00'), 'Salario');
    expect(edicion).toMatchObject({
      abierta: true,
      reciboId: 'r',
      lineaId: '2',
      monto: '250.00',
      montoActual: '250.00',
    });
  });

  it('avisa que no hay saldo conocido en un descuento voluntario sin monto total', () => {
    const sinTotal = {
      ...recibo,
      avisos: [{ codigo: 'saldo_de_deuda_sin_cubrir', detalle: 'v1', causa: 'monto_desconocido' }],
    };
    const descuento = { ...linea('1', 'descuento'), descuentoProgramadoId: 'v1' };

    expect(ajusteDe(sinTotal, descuento, 'Préstamo').saldoDesconocido).toBe(true);
    expect(ajusteDe(recibo, descuento, 'Préstamo').saldoDesconocido).toBe(false);
  });

  it('pide un monto distinto y válido, y el motivo', () => {
    const edicion = ajusteDe(recibo, linea('2', 'ingreso', '250.00'), 'Salario');
    expect(Object.keys(problemasDeAjuste(edicion))).toEqual(['monto', 'motivo']);
    expect(problemasDeAjuste({ ...edicion, monto: 'mucho', motivo: 'x' }).monto).toMatch(/dos decimales/);
    expect(problemasDeAjuste({ ...edicion, monto: '260,5', motivo: 'Pago acordado' })).toEqual({});
  });

  it('manda el monto con punto y el motivo sin espacios sobrantes', () => {
    const edicion = {
      ...ajusteDe(recibo, linea('2', 'ingreso'), 'Salario'),
      monto: ' 260,5 ',
      motivo: ' Pago acordado ',
    };
    expect(datosDeAjuste(edicion)).toEqual({ monto: '260.5', motivo: 'Pago acordado' });
  });
});

describe('lineasPorTipo', () => {
  it('ordena ingresos antes que descuentos y omite lo que no hay', () => {
    expect(lineasPorTipo(recibo).map((g) => g.tipo)).toEqual(['ingreso', 'descuento']);
  });
});
