import { describe, expect, it } from 'vitest';
import { ReglaDePagoAclarado, ReglaDePagoDeCompra } from './libro-de-compras-pagos.js';
import { CONTEXTO } from './pruebas-de-libro-de-compras.soporte.js';

const contexto = { ...CONTEXTO, fechaDeInicio: '2026-07-01' };

const aclarado = (fecha: string, fechaDelPagoAclarado: string) => ({
  ...{ id: 'e1', nombre: 'libro-de-compras.pago_aclarado', version: 1, ocurridoEn: new Date('2026-09-01') },
  datos: {
    ...{ pagoId: 'p', empresaId: 'e', documentoId: 'd', proveedorId: 'v', serie: 'A', numero: '1', sentido: 'pago' },
    ...{ forma: 'efectivo', fecha, fechaDelPagoAclarado, montoCentavos: 112_000, retencionNoPracticadaCentavos: 0 },
    ...{ tratoDeLaRetencion: null, movimientoBancario: null, conDineroGuardado: false },
  },
});

const planear = (fecha: string, original = fecha) =>
  new ReglaDePagoAclarado().planear(aclarado(fecha, original), contexto);

describe('aclarar un pago anterior al inicio', () => {
  it('no genera partida: nunca estuvo en «por aclarar»', () => {
    expect(planear('2026-03-15')).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-03-15' });
  });

  it('si el movimiento del banco es posterior, se salda contra la apertura', () => {
    const plan = planear('2026-07-03', '2026-06-30');
    expect(plan.tipo === 'partida' && plan.partida.lineas[0]!.rol).toBe('apertura_por_regularizar');
  });

  it('con el pago del inicio en adelante y el movimiento anterior, vacía «por aclarar» contra la apertura', () => {
    const plan = planear('2026-06-30', '2026-07-03');

    expect(plan.tipo === 'partida' && plan.partida).toMatchObject({
      fechaDelHecho: '2026-07-03',
      lineas: [
        { rol: 'compras_pagadas_por_aclarar', debe: 112_000, haber: 0 },
        { rol: 'apertura_por_regularizar', debe: 0, haber: 112_000 },
      ],
    });
  });

  it('el posterior al inicio sale de la transitoria', () => {
    const plan = planear('2026-08-01');
    expect(plan.tipo === 'partida' && plan.partida.lineas[0]!.rol).toBe('compras_pagadas_por_aclarar');
  });
});

describe('pagar una factura anterior al inicio de la empresa (caso 15)', () => {
  const pago = (fecha: string, fechaDeEmision: string, inicioDeLaEmpresa: string) => {
    const evento = aclarado(fecha, fecha);
    const datos = { ...evento.datos, fechaDeEmision };
    const plan = new ReglaDePagoDeCompra().planear({ ...evento, datos }, { ...contexto, inicioDeLaEmpresa });
    if (plan.tipo !== 'partida') throw new Error('Sin partida');
    const { fechaDelHecho, lineas } = plan.partida;
    return { fechaDelHecho, dinero: lineas.at(-1)!.rol };
  };

  it('con la compra asentada en el inicio, el pago también, contra la apertura', () => {
    expect(pago('2026-06-28', '2026-06-28', '2026-07-01')).toEqual({
      fechaDelHecho: '2026-07-01',
      dinero: 'apertura_por_regularizar',
    });
  });

  it('si la compra tampoco tiene partida, queda con su fecha', () => {
    expect(pago('2026-04-28', '2026-04-28', '2026-05-01').fechaDelHecho).toBe('2026-04-28');
  });

  it('pagada antes pero emitida del inicio en adelante, queda con su fecha: la apertura trae el anticipo', () => {
    expect(pago('2026-06-28', '2026-07-05', '2026-07-01').fechaDelHecho).toBe('2026-06-28');
  });
});
