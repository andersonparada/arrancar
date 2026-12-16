import { describe, expect, it } from 'vitest';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { ReglaDeDeclaracionPagada, ReglaDeIsrRetenidoPagado } from './planilla-declaraciones.js';
import {
  ReglaDePagoDePlanillaRegistrado,
  ReglaDeRetiroDePlanillaAbierto,
  ReglaDeRetiroDePlanillaLiquidado,
} from './planilla-pagos.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

describe('pagos, retiros y declaraciones', () => {
  const pago = (cambios: object) =>
    new ReglaDePagoDePlanillaRegistrado().planear(
      evento('planilla.pago_registrado', {
        empresaId: 'e',
        pagoId: 'pg-1',
        numero: 1,
        anio: 2026,
        forma: 'transferencia',
        fecha: '2026-12-01',
        movimientoId: 'm-1',
        cuentaBancariaId: 'banco-1',
        retiroId: null,
        montoCentavos: 150_000,
        recibos: [
          { reciboId: 'r1', trabajadorId: 't1', terceroId: 'ter-1', montoCentavos: 100_000 },
          { reciboId: 'r2', trabajadorId: 't2', terceroId: 'ter-2', montoCentavos: 50_000 },
        ],
        ...cambios,
      }),
    );

  it('pagar por banco cancela los sueldos por tercero contra la cuenta del movimiento (A1)', () => {
    const plan = pago({});

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'sueldos_por_pagar', terceroId: 'ter-1', debe: 100_000 },
      { rol: 'sueldos_por_pagar', terceroId: 'ter-2', debe: 50_000 },
      { rol: 'cuenta_bancaria', llave: 'banco-1', haber: 150_000 },
    ]);
  });

  it('el efectivo sale del retiro, el pago sin banco de la caja general y el banco sin cuenta es incompleto', () => {
    expect(
      lineasDe(pago({ forma: 'efectivo', movimientoId: null, cuentaBancariaId: null, retiroId: 'ret-1' })).at(-1),
    ).toMatchObject({ rol: 'efectivo_para_planilla' });
    expect(
      lineasDe(pago({ forma: 'efectivo_sin_banco', movimientoId: null, cuentaBancariaId: null })).at(-1),
    ).toMatchObject({ rol: 'caja_general_de_planilla' });
    expect(() => pago({ cuentaBancariaId: null })).toThrow(HechoIncompleto);
  });

  const liquidacion = (cambios: object) =>
    new ReglaDeRetiroDePlanillaLiquidado().planear(
      evento('planilla.retiro_liquidado', {
        empresaId: 'e',
        retiroId: 'ret-1',
        numero: 1,
        anio: 2026,
        fecha: '2026-12-05',
        movimientoId: 'm-1',
        cuentaBancariaId: 'banco-1',
        montoCentavos: 500_000,
        sobranteCentavos: 100_000,
        faltanteCentavos: 20_000,
        destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
        movimientoDeDepositoId: 'm-2',
        cuentaDeDepositoId: 'banco-2',
        custodioTerceroId: 'ter-c',
        ...cambios,
      }),
    );

  it('el retiro con devolución a otra cuenta y el faltante con el tercero del custodio cuadra (A2, A3)', () => {
    const plan = liquidacion({});

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuenta_bancaria', llave: 'banco-2', debe: 100_000 },
      {
        rol: 'prestamos_y_deudas_de_empleados',
        terceroId: 'ter-c',
        alternativa: { rol: 'cuentas_por_cobrar_a_empleados' },
        debe: 20_000,
      },
      { rol: 'efectivo_para_planilla', haber: 120_000 },
    ]);
  });

  it('el faltante sin cobrar va a pérdidas no deducibles, y cobrado sin tercero es incompleto', () => {
    expect(lineasDe(liquidacion({ destinoDelFaltante: 'perdida', custodioTerceroId: null }))[1]).toMatchObject({
      rol: 'perdidas_no_deducibles',
    });
    expect(() => liquidacion({ custodioTerceroId: null })).toThrow(HechoIncompleto);
  });

  it('abrir un retiro lo saca del banco hacia el efectivo para planilla', () => {
    const plan = new ReglaDeRetiroDePlanillaAbierto().planear(
      evento('planilla.retiro_abierto', {
        retiroId: 'ret-1',
        numero: 1,
        anio: 2026,
        fecha: '2026-12-01',
        cuentaBancariaId: 'banco-1',
        montoCentavos: 500_000,
      }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'efectivo_para_planilla', debe: 500_000 },
      { rol: 'cuenta_bancaria', haber: 500_000 },
    ]);
  });

  it('la declaración paga cada cuota con su llave y los recargos van a pérdidas no deducibles (C4, C5)', () => {
    const datos = {
      declaracionId: 'd-1',
      mes: '2026-11-01',
      fecha: '2026-12-10',
      cuentaBancariaId: 'banco-1',
      montoCentavos: 20_500,
      laboralCentavos: 4_830,
      patronalCentavos: 10_670,
      irtraCentavos: 1_000,
      intecapCentavos: 1_000,
    };
    const plan = new ReglaDeDeclaracionPagada().planear(evento('planilla.declaracion_pagada', datos));

    expect(descuadre(plan)).toBe(0);
    expect(
      lineasDe(plan)
        .filter(({ rol }) => rol === 'cuotas_de_seguridad_social_por_pagar')
        .map(({ llave }) => llave),
    ).toEqual(['laboral', 'patronal', 'irtra', 'intecap']);
    expect(lineasDe(plan)).toContainEqual(expect.objectContaining({ rol: 'perdidas_no_deducibles', debe: 3_000 }));
  });

  it('el ISR retenido pagado cancela el pasivo propio de los asalariados', () => {
    const plan = new ReglaDeIsrRetenidoPagado().planear(
      evento('planilla.isr_retenido_pagado', {
        pagoId: 'i-1',
        mes: '2026-11-01',
        fecha: '2026-12-10',
        cuentaBancariaId: 'banco-1',
        montoCentavos: 5_000,
      }),
    );

    expect(lineasDe(plan)[0]).toMatchObject({ rol: 'isr_de_asalariados_por_pagar', debe: 5_000 });
  });
});
