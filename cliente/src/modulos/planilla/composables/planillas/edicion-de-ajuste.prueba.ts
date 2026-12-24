import { describe, expect, it } from 'vitest';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';
import {
  ajusteCerrado,
  ajusteDe,
  datosDeAjuste,
  lineasPorTipo,
  problemasDeAjuste,
  sePuedeAjustar,
} from './edicion-de-ajuste';

const linea = (id: string, tipo: LineaDeRecibo['tipo'], monto: string | null = '100.00') =>
  ({ id, tipo, monto, nombreDelConcepto: tipo === 'ingreso' ? 'Salario' : 'Préstamo' }) as LineaDeRecibo;
const recibo = {
  id: 'r',
  nombreDelTrabajador: 'Ana',
  lineas: [linea('1', 'descuento'), linea('2', 'ingreso')],
} as Recibo;

describe('ajuste de una línea', () => {
  it('se abre con el monto actual ya escrito', () => {
    const edicion = ajusteDe(recibo, linea('2', 'ingreso', '250.00'));
    expect(edicion).toMatchObject({
      abierta: true,
      reciboId: 'r',
      lineaId: '2',
      nombreDelConcepto: 'Salario',
      monto: '250.00',
      montoActual: '250.00',
    });
  });

  it('avisa que no hay saldo conocido en un descuento voluntario sin monto total', () => {
    const descuento = { ...linea('1', 'descuento'), descuentoProgramadoId: 'v1' };

    expect(ajusteDe(recibo, { ...descuento, sinSaldoConocido: true }).saldoDesconocido).toBe(true);
    expect(ajusteDe(recibo, descuento).saldoDesconocido).toBe(false);
  });

  it('pide un monto distinto y válido, y el motivo', () => {
    const edicion = ajusteDe(recibo, linea('2', 'ingreso', '250.00'));
    expect(Object.keys(problemasDeAjuste(edicion))).toEqual(['monto', 'motivo']);
    expect(problemasDeAjuste({ ...edicion, monto: 'mucho', motivo: 'x' }).monto).toMatch(/dos decimales/);
    expect(problemasDeAjuste({ ...edicion, monto: '260.5', motivo: 'Pago acordado' })).toEqual({});
  });

  it('manda el monto con punto y el motivo sin espacios sobrantes', () => {
    const edicion = {
      ...ajusteDe(recibo, linea('2', 'ingreso')),
      monto: ' 260.5 ',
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

describe('qué líneas se ajustan a mano', () => {
  it.each(['condonacion_de_deuda', 'condonacion_aplicada', 'reintegro_de_descuento', 'igss_laboral_asumida'] as const)(
    '%s no',
    (naturaleza) => expect(sePuedeAjustar({ monto: '10.00', naturaleza })).toBe(false),
  );

  it('las demás sí, salvo que no se vea el monto', () => {
    expect(sePuedeAjustar({ monto: '10.00', naturaleza: 'salario_ordinario' })).toBe(true);
    expect(sePuedeAjustar({ monto: null, naturaleza: 'salario_ordinario' })).toBe(false);
  });
});

describe('el ajuste sobre la cuota del plan', () => {
  const base = { ...ajusteCerrado(), montoActual: '100.00', monto: '300', motivo: 'Pide pagar antes' };

  it('solo pide el papel cuando el servidor lo exigió, y lo manda', () => {
    expect(problemasDeAjuste(base)).toEqual({});
    expect(datosDeAjuste(base)).not.toHaveProperty('peticionDePagoAnticipado');
    const pedida = { ...base, pidePeticion: true };
    expect(problemasDeAjuste(pedida)).toHaveProperty('peticionDePagoAnticipado');
    const conPapel = { ...pedida, peticionDePagoAnticipado: ' Carta 12 ' };
    expect(problemasDeAjuste(conPapel)).toEqual({});
    expect(datosDeAjuste(conPapel).peticionDePagoAnticipado).toBe('Carta 12');
  });
});
