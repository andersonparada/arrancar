import { describe, expect, it } from 'vitest';
import { DestinoDelFaltanteDesconocido, HechoIncompleto } from '../errores-de-hechos.js';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeAjusteAnulado, ReglaDeAjusteRegistrado } from './cuentas-por-pagar-ajustes.js';
import { ReglaDePagoAnulado, ReglaDePagoReaplicado, ReglaDePagoRegistrado } from './cuentas-por-pagar-pagos.js';
import { ReglaDeReintegroAnulado, ReglaDeReintegroRegistrado } from './cuentas-por-pagar-reintegros.js';
import {
  ReglaDeRetiroAnulado,
  ReglaDeRetiroLiquidado,
  ReglaDeRetiroReabierto,
  ReglaDeRetiroRegistrado,
} from './cuentas-por-pagar-retiros.js';
import { ReglaDeDocumentoPorPagarSinPartida } from './cuentas-por-pagar-sin-partida.js';

const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version: 1,
  datos,
  ocurridoEn: new Date('2026-05-04T12:00:00Z'),
});

function lineasDe(plan: PlanDeHecho): LineaPlanificada[] {
  if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
  return plan.partida.lineas;
}

const pago = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  pagoId: 'pago-1',
  numero: 7,
  proveedorId: 'prov-1',
  forma: 'cheque',
  fecha: '2026-05-10',
  montoCentavos: 50_000,
  montoEnQuetzalesCentavos: 50_000,
  cuentaBancariaId: 'banco-1',
  efecto: 'banco',
  aplicaciones: [],
  ...cambios,
});

const CONTEXTO = { fechaDeInicio: '2026-05-01' } as ContextoDeReglas;

const planearPago = (cambios?: Record<string, unknown>) =>
  new ReglaDePagoRegistrado().planear(evento('cuentas-por-pagar.pago_registrado', pago(cambios)), CONTEXTO);

describe('pagos', () => {
  it('un pago con cheque baja Proveedores y sale de la cuenta bancaria, el día del cheque', () => {
    const plan = planearPago();

    expect(plan).toMatchObject({ partida: { fechaDelHecho: '2026-05-10', origen: { documentoId: 'pago-1' } } });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'proveedores', proveedorId: 'prov-1', debe: 50_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', cuentaBancariaId: 'banco-1', haber: 50_000 },
    ]);
  });

  it('un pago en otra moneda asienta lo que liquida en quetzales, no el monto en la moneda de los cargos', () => {
    const plan = planearPago({ montoCentavos: 110_200, montoEnQuetzalesCentavos: 826_500 });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'proveedores', debe: 826_500 },
      { rol: 'cuenta_bancaria', haber: 826_500 },
    ]);
  });

  it.each([
    ['transitoria_por_aplicar', 'pagos_por_aplicar'],
    ['efectivo', 'efectivo_para_pagos'],
    ['apertura', 'puente_de_apertura'],
    ['correccion_de_error', 'apertura_por_regularizar'],
  ])('el efecto %s sale de %s', (efecto, rol) => {
    expect(lineasDe(planearPago({ efecto, cuentaBancariaId: null }))[1]).toMatchObject({ rol, haber: 50_000 });
  });

  it('un pago por banco sin cuenta bancaria es un evento incompleto', () => {
    expect(() => planearPago({ cuentaBancariaId: null })).toThrow(HechoIncompleto);
  });

  it('reaplicar un pago no lleva partida', () => {
    const plan = new ReglaDePagoReaplicado().planear(
      evento('cuentas-por-pagar.pago_reaplicado', { pagoId: 'pago-1', fecha: '2026-06-01' }),
    );

    expect(plan).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-06-01' });
  });

  it.each([
    ['sin_inverso', { forma: 'cancelar', sinVeto: false }],
    ['con_inverso', { forma: 'reversar' }],
    [null, { forma: 'reversar' }],
  ])('anular un pago (%s) se decide entre cancelar y reversar', (anulacionEnBancos, esperada) => {
    const plan = new ReglaDePagoAnulado().planear(
      evento('cuentas-por-pagar.pago_anulado', { pagoId: 'pago-1', fecha: '2026-06-01', anulacionEnBancos }),
    );

    expect(plan).toMatchObject({ tipo: 'cancelacion', cancelacion: { cancelacion: esperada } });
  });
});

describe('ajustes y reintegros', () => {
  const ajuste = (efecto: string) =>
    new ReglaDeAjusteRegistrado().planear(
      evento('cuentas-por-pagar.ajuste_registrado', {
        ajusteId: 'aj-1',
        proveedorId: 'prov-1',
        serie: 'N',
        numero: '9',
        montoCentavos: 1_500,
        montoEnQuetzalesCentavos: 1_500,
        fecha: '2026-05-20',
        causa: 'no_recuperable',
        efecto,
      }),
    );

  it('un ajuste en otra moneda asienta su equivalente en quetzales', () => {
    const plan = new ReglaDeAjusteRegistrado().planear(
      evento('cuentas-por-pagar.ajuste_registrado', {
        ajusteId: 'aj-2',
        proveedorId: 'prov-1',
        serie: null,
        numero: '9',
        montoCentavos: 100,
        montoEnQuetzalesCentavos: 760,
        fecha: '2026-05-20',
        causa: 'diferencia_menor',
        efecto: 'ingreso',
      }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'proveedores', debe: 760 },
      { rol: 'otros_ingresos', haber: 760 },
    ]);
  });

  it('pérdida y transitoria cargan su cuenta contra Proveedores; el ingreso, al revés', () => {
    expect(lineasDe(ajuste('perdida'))).toMatchObject([
      { rol: 'perdidas_no_deducibles', debe: 1_500 },
      { rol: 'proveedores', haber: 1_500 },
    ]);
    expect(lineasDe(ajuste('transitoria'))[0]).toMatchObject({ rol: 'saldos_por_regularizar', debe: 1_500 });
    expect(lineasDe(ajuste('ingreso'))).toMatchObject([
      { rol: 'proveedores', debe: 1_500 },
      { rol: 'otros_ingresos', haber: 1_500 },
    ]);
  });

  it('anular un ajuste lo reversa', () => {
    const plan = new ReglaDeAjusteAnulado().planear(
      evento('cuentas-por-pagar.ajuste_anulado', { ajusteId: 'aj-1', fecha: '2026-06-01' }),
    );

    expect(plan).toMatchObject({ cancelacion: { cancelacion: { forma: 'reversar' } } });
  });

  it('un reintegro por depósito entra al banco y baja el saldo a favor del proveedor; en efectivo, al efectivo para pagos', () => {
    const reintegro = (efecto: string) =>
      new ReglaDeReintegroRegistrado().planear(
        evento('cuentas-por-pagar.reintegro_registrado', {
          reintegroId: 're-1',
          numero: 2,
          proveedorId: 'prov-1',
          forma: 'deposito',
          fecha: '2026-05-21',
          montoCentavos: 8_000,
          cuentaBancariaId: efecto === 'banco' ? 'banco-2' : null,
          efecto,
        }),
      );

    expect(lineasDe(reintegro('banco'))).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-2', cuentaBancariaId: 'banco-2', debe: 8_000 },
      { rol: 'proveedores', haber: 8_000 },
    ]);
    expect(lineasDe(reintegro('efectivo'))[0]).toMatchObject({ rol: 'efectivo_para_pagos' });
  });

  it('anular un reintegro sin inverso cancela', () => {
    const plan = new ReglaDeReintegroAnulado().planear(
      evento('cuentas-por-pagar.reintegro_anulado', {
        reintegroId: 're-1',
        fecha: '2026-06-01',
        anulacionEnBancos: 'sin_inverso',
      }),
    );

    expect(plan).toMatchObject({ cancelacion: { cancelacion: { forma: 'cancelar', sinVeto: false } } });
  });
});

describe('retiros de efectivo y documentos por pagar', () => {
  const retiro = {
    retiroId: 'ret-1',
    numero: 3,
    fecha: '2026-05-05',
    montoCentavos: 20_000,
    cuentaBancariaId: 'banco-1',
    custodio: 'Juan',
  };

  it('retirar efectivo lo saca del banco hacia efectivo para pagos', () => {
    const plan = new ReglaDeRetiroRegistrado().planear(evento('cuentas-por-pagar.retiro_registrado', retiro));

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'efectivo_para_pagos', debe: 20_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', haber: 20_000 },
    ]);
  });

  it('liquidar lo devuelto lo regresa al banco; el faltante va a su destino y sin destino queda con error', () => {
    const regla = new ReglaDeRetiroLiquidado();
    const liquidacion = {
      retiroId: 'ret-1',
      numero: 3,
      fecha: '2026-05-30',
      devueltoCentavos: 5_000,
      cuentaBancariaId: 'banco-2',
      destinoDelFaltante: null,
    };
    const planear = (cambios: object) =>
      lineasDe(regla.planear(evento('cuentas-por-pagar.retiro_liquidado', { ...liquidacion, ...cambios })));

    expect(planear({ faltanteCentavos: 0 })).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-2', cuentaBancariaId: 'banco-2', debe: 5_000 },
      { rol: 'efectivo_para_pagos', haber: 5_000 },
    ]);
    expect(planear({ faltanteCentavos: 100, destinoDelFaltante: 'perdida' })).toMatchObject([
      { rol: 'cuenta_bancaria', debe: 5_000 },
      { rol: 'perdidas_no_deducibles', debe: 100 },
      { rol: 'efectivo_para_pagos', haber: 5_100 },
    ]);
    expect(
      planear({ faltanteCentavos: 100, devueltoCentavos: 0, destinoDelFaltante: 'cuenta_por_cobrar_al_custodio' }),
    ).toMatchObject([
      { rol: 'cuentas_por_cobrar_a_empleados', debe: 100 },
      { rol: 'efectivo_para_pagos', haber: 100 },
    ]);
    expect(() => planear({ faltanteCentavos: 100 })).toThrow(DestinoDelFaltanteDesconocido);
  });

  it('anular o reabrir un retiro decide entre cancelar y reversar según Bancos', () => {
    const anulado = new ReglaDeRetiroAnulado().planear(
      evento('cuentas-por-pagar.retiro_anulado', {
        retiroId: 'ret-1',
        fecha: '2026-06-01',
        anulacionEnBancos: 'con_inverso',
      }),
    );
    const reabierto = new ReglaDeRetiroReabierto().planear(
      evento('cuentas-por-pagar.retiro_reabierto', {
        retiroId: 'ret-1',
        fecha: '2026-06-01',
        anulacionEnBancos: 'sin_inverso',
      }),
    );

    expect(anulado).toMatchObject({ cancelacion: { cancelacion: { forma: 'reversar' } } });
    expect(reabierto).toMatchObject({
      cancelacion: {
        origen: { modulo: 'cuentas-por-pagar.liquidaciones-de-retiros' },
        cancelacion: { forma: 'cancelar' },
      },
    });
  });

  it('autorizar, desautorizar y anular un documento por pagar no llevan partida', () => {
    const regla = new ReglaDeDocumentoPorPagarSinPartida();

    expect(regla.nombres).toHaveLength(3);
    expect(regla.planear(evento('cuentas-por-pagar.documento_autorizado', {}))).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2026-05-04',
    });
  });
});
