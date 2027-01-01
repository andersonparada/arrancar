import { describe, expect, it } from 'vitest';
import { anulado, base, contrariaDe, evento, saldos } from './contrarias-de-planilla.soporte.js';

/** Las anulaciones de CT-ORI-p fuera de la planilla y el pago. */

describe('las demás anulaciones de Planilla', () => {
  const alta = (nombre: string, datos: object) => evento(`planilla.${nombre}`, { ...base, ...datos });
  const baja = (nombre: string, datos: object = {}) => evento(`planilla.${nombre}`, { ...anulado, ...datos });
  const deudor = { clase: 'deuda_con_el_patrono', movimientoDeDescuentoId: 'm', montoCentavos: 20_000 };
  const cuotas = { laboralCentavos: 19_320, patronalCentavos: 42_680, irtraCentavos: 4_000, intecapCentavos: 4_000 };

  it.each([
    {
      nombre: 'un retiro',
      registrado: alta('retiro_abierto', { retiroId: 'ret', montoCentavos: 500_000 }),
      anulacion: baja('retiro_anulado', { retiroId: 'ret', anulacionEnBancos: 'con_inverso' }),
      esperado: [
        ['efectivo_para_planilla', -500_000],
        ['cuenta_bancaria', 500_000],
      ],
    },
    {
      nombre: 'un abono por depósito',
      registrado: alta('abono_registrado', { ...deudor, forma: 'deposito' }),
      anulacion: baja('abono_anulado', { movimientoDeDescuentoId: 'm' }),
      esperado: [
        ['cuenta_bancaria', -20_000],
        ['prestamos_y_deudas_de_empleados', 20_000],
      ],
    },
    {
      nombre: 'un reintegro',
      registrado: alta('reintegro_registrado', { ...deudor, forma: 'transferencia' }),
      anulacion: baja('reintegro_anulado', { movimientoDeDescuentoId: 'm', forma: 'transferencia' }),
      esperado: [
        ['prestamos_y_deudas_de_empleados', -20_000],
        ['cuenta_bancaria', 20_000],
      ],
    },
    {
      nombre: 'un anticipo',
      registrado: alta('anticipo_pagado', { descuentoId: 'd', forma: 'transferencia', montoCentavos: 50_000 }),
      anulacion: baja('anticipo_anulado', { descuentoId: 'd', anulacionEnBancos: 'con_inverso' }),
      esperado: [
        ['cuentas_por_cobrar_a_empleados', -50_000],
        ['cuenta_bancaria', 50_000],
      ],
    },
    {
      nombre: 'una declaración del IGSS con recargos',
      registrado: alta('declaracion_pagada', {
        ...cuotas,
        declaracionId: 'dec',
        mes: '2026-01-01',
        montoCentavos: 72_000,
      }),
      anulacion: baja('pago_de_declaracion_anulado', { declaracionId: 'dec', mes: '2026-01-01' }),
      esperado: [
        ['cuotas_de_seguridad_social_por_pagar', -19_320],
        ['cuotas_de_seguridad_social_por_pagar', -42_680],
        ['cuotas_de_seguridad_social_por_pagar', -4_000],
        ['cuotas_de_seguridad_social_por_pagar', -4_000],
        ['apertura_por_regularizar', -2_000],
        ['cuenta_bancaria', 72_000],
      ],
    },
    {
      nombre: 'un pago de ISR',
      registrado: alta('isr_retenido_pagado', { pagoId: 'isr', mes: '2026-01-01', montoCentavos: 5_000 }),
      anulacion: baja('pago_de_isr_anulado', { pagoId: 'isr', mes: '2026-01-01' }),
      esperado: [
        ['isr_de_asalariados_por_pagar', -5_000],
        ['cuenta_bancaria', 5_000],
      ],
    },
    {
      nombre: 'un ajuste a la cuota mínima',
      registrado: alta('ajuste_minimo_registrado', {
        ...{ declaracionId: 'dec', mes: '2026-01-01' },
        partes: [{ destino: 'administracion', localidadId: 'loc-1', montoCentavos: 6_000 }],
      }),
      anulacion: baja('ajuste_minimo_anulado', { declaracionId: 'dec', mes: '2026-01-01' }),
      esperado: [
        ['apertura_por_regularizar', -6_000],
        ['cuotas_de_seguridad_social_por_pagar', 6_000],
      ],
    },
  ])('$nombre', async ({ registrado, anulacion, esperado }) => {
    expect(await saldos({ altas: [registrado], anulacion })).toEqual(esperado);
  });

  it('una declaración con recargos y redondeo a la vez salda las dos diferencias contra la transitoria', async () => {
    const pagada = { ...cuotas, declaracionId: 'dec', mes: '2026-01-01', montoCentavos: 71_995 };
    const lineas = await saldos({
      altas: [alta('declaracion_pagada', { ...pagada, redondeoAFavorCentavos: 5 })],
      anulacion: baja('pago_de_declaracion_anulado', { declaracionId: 'dec', mes: '2026-01-01' }),
    });

    expect(lineas.filter(([rol]) => rol === 'apertura_por_regularizar')).toEqual([
      ['apertura_por_regularizar', -2_000],
      ['apertura_por_regularizar', 5],
    ]);
    expect(lineas).toContainEqual(['cuenta_bancaria', 71_995]);
  });

  it('un abono en efectivo dice contra qué saldar la caja si el dinero nunca entró', async () => {
    const lineas = await contrariaDe({
      altas: [alta('abono_registrado', { ...deudor, forma: 'efectivo' })],
      anulacion: baja('abono_anulado', { movimientoDeDescuentoId: 'm' }),
    });

    expect(lineas[0]).toMatchObject({
      rol: 'apertura_por_regularizar',
      haber: 20_000,
      descripcion: expect.stringContaining('si el dinero se devolvió'),
    });
  });

  it('una deuda con su aumento baja las dos de lo que debe el trabajador', async () => {
    const deuda = (montoCentavos: number) => alta('deuda_registrada', { descuentoId: 'd', montoCentavos });
    const lineas = await contrariaDe({
      altas: [deuda(50_000), deuda(20_000)],
      anulacion: baja('deuda_anulada', { descuentoId: 'd' }),
    });
    const prestamos = lineas.filter(({ rol }) => rol === 'prestamos_y_deudas_de_empleados');

    expect(prestamos.reduce((suma, { haber }) => suma + haber, 0)).toBe(70_000);
    expect(lineas[1]!.descripcion).toContain('Se salda contra Otros ingresos');
  });
});
