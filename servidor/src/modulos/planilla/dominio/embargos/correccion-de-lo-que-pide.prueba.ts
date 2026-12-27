import { describe, expect, it } from 'vitest';
import { conLaMedidaDelFiniquito, loQuePideCorregido, type LoQuePide } from './correccion-de-lo-que-pide.js';

const cuota = { forma: 'cuota' as const, cuota: '2100', porcentaje: null, montoTotal: null };

describe('lo que una orden pide, escrito de nuevo', () => {
  it('deja la cuota y el total con dos decimales', () => {
    expect(loQuePideCorregido({ ...cuota, montoTotal: '5000.5' })).toEqual({
      forma: 'cuota',
      cuota: '2100.00',
      porcentaje: null,
      monto_total: '5000.50',
    });
  });

  it('el tope por mes se guarda en la cuota', () => {
    const corregido = loQuePideCorregido({ ...cuota, forma: 'monto_mensual', cuota: '1500' });

    expect(corregido).toMatchObject({ forma: 'monto_mensual', cuota: '1500.00', porcentaje: null });
  });

  it('con porcentaje no queda cuota', () => {
    const corregido = loQuePideCorregido({ ...cuota, forma: 'porcentaje', porcentaje: '35' });

    expect(corregido).toMatchObject({ cuota: null, porcentaje: '35.0000' });
  });

  it('el porcentaje admite cuatro decimales, como en el registro', () => {
    const corregido = loQuePideCorregido({ ...cuota, forma: 'porcentaje', porcentaje: '12.3456' });

    expect(corregido.porcentaje).toBe('12.3456');
  });

  it.each([
    {
      caso: 'un porcentaje de cinco decimales',
      solicitud: { ...cuota, forma: 'porcentaje' as const, porcentaje: '1.23456' },
    },
    { caso: 'sin cuota', solicitud: { ...cuota, cuota: null } },
    { caso: 'cuota cero', solicitud: { ...cuota, cuota: '0' } },
    { caso: 'un porcentaje de más de 100', solicitud: { ...cuota, forma: 'porcentaje' as const, porcentaje: '101' } },
    { caso: 'un total que no es número', solicitud: { ...cuota, montoTotal: 'mil' } },
  ])('rechaza $caso', ({ solicitud }) => {
    expect(() => loQuePideCorregido(solicitud)).toThrow(
      expect.objectContaining({ codigo: 'cambio_de_la_orden_invalido' }),
    );
  });
});

const vigente = {
  clase: 'embargo_comun' as const,
  alcanzaIndemnizacion: false,
  enLaLiquidacion: 'no_alcanza' as const,
  montoEnLaLiquidacion: null,
};
const enPorcentaje = { ...vigente, enLaLiquidacion: 'porcentaje_de_la_orden' as const };
const conMonto = { ...vigente, enLaLiquidacion: 'monto_ordenado' as const, montoEnLaLiquidacion: '5000.00' };
const conTopePorMes = { ...vigente, enLaLiquidacion: 'lo_que_falta_del_mes' as const };

const corregir = (pedido: LoQuePide, orden: Parameters<typeof conLaMedidaDelFiniquito>[1]['vigente']) =>
  conLaMedidaDelFiniquito(loQuePideCorregido(pedido), { pedido, vigente: orden });

describe('lo que pide la orden junto con su medida en el finiquito', () => {
  it.each([
    {
      caso: 'una cuota con «porcentaje de la orden»',
      pedido: cuota,
      orden: enPorcentaje,
      codigo: 'descuento_porcentaje_de_la_orden_sin_porcentaje',
    },
    {
      caso: 'un total menor que el monto del finiquito',
      pedido: { ...cuota, montoTotal: '3000' },
      orden: conMonto,
      codigo: 'descuento_monto_en_la_liquidacion_invalido',
    },
    {
      caso: 'una cuota con «lo que falta del mes»',
      pedido: cuota,
      orden: conTopePorMes,
      codigo: 'descuento_lo_que_falta_del_mes_sin_tope_por_mes',
    },
  ])('rechaza $caso', ({ pedido, orden, codigo }) => {
    expect(() => corregir(pedido, orden)).toThrow(expect.objectContaining({ codigo }));
  });

  it('se corrigen a la vez la forma y la medida; el monto de antes se suelta', () => {
    expect(corregir({ ...cuota, enLaLiquidacion: 'no_alcanza' }, conMonto)).toMatchObject({
      forma: 'cuota',
      en_la_liquidacion: 'no_alcanza',
      monto_en_la_liquidacion: null,
    });
  });

  it('se corrige el monto del finiquito junto con el total', () => {
    const pedido = { ...cuota, montoTotal: '3000', montoEnLaLiquidacion: '3000' };

    expect(corregir(pedido, conMonto)).toMatchObject({ monto_total: '3000.00', monto_en_la_liquidacion: '3000.00' });
  });
});

describe('la indemnización al corregir lo que pide', () => {
  const alimentos = { ...vigente, clase: 'embargo_alimentos' as const, enLaLiquidacion: 'monto_ordenado' as const };
  const orden = { ...alimentos, montoEnLaLiquidacion: '500.00' };

  it('se cambia si se escribe y queda la de la orden si no', () => {
    expect(corregir({ ...cuota, alcanzaIndemnizacion: true }, orden).alcanza_indemnizacion).toBe(true);
    expect(corregir(cuota, orden).alcanza_indemnizacion).toBe(false);
  });

  it('un embargo común no la alcanza', () => {
    expect(() => corregir({ ...cuota, alcanzaIndemnizacion: true }, conMonto)).toThrow(
      expect.objectContaining({ codigo: 'descuento_indemnizacion_solo_de_alimentos' }),
    );
  });
});
