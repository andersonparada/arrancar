import { describe, expect, it } from 'vitest';
import { ReglaDePagoAclarado } from './libro-de-compras-pagos.js';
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
