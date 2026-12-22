import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo } from '../entrada.js';
import {
  codigos,
  comun,
  datosDe,
  deAlimentos,
  deId,
  deIndemnizacion,
  delSistema,
  reciboCon,
} from './descuentos-de-finiquito.soporte.js';

/** PL-8f, undécima revisión: el tope del mes solo rige en `lo_que_falta_del_mes`. Pensión de Q1,500 al mes, ya cubierta. */
const pension = (cambios: Partial<DescuentoDeCalculo> = {}) =>
  deAlimentos('a1', {
    forma: 'monto_mensual',
    cuota: 150_000,
    descontadoEnElMes: 150_000,
    alcanzaIndemnizacion: true,
    ...cambios,
  });
const ordenado = (cambios: Partial<DescuentoDeCalculo> = {}) =>
  pension({ enLaLiquidacion: 'monto_ordenado', montoEnLaLiquidacion: 1_000_000, ...cambios });

const conIndemnizacion = (base: number, orden: DescuentoDeCalculo) =>
  reciboCon([deIndemnizacion(base)], datosDe([orden]));

describe('la cuota del mes no limita lo que la orden manda retener del finiquito', () => {
  it.each([
    { caso: 'monto ordenado con base suficiente', base: 4_000_000, orden: ordenado(), monto: 1_000_000 },
    {
      caso: 'monto ordenado menos lo que tomó otro finiquito',
      base: 4_000_000,
      orden: ordenado({ montoEnLaLiquidacion: 600_000 }),
      monto: 600_000,
    },
    { caso: 'hasta el límite', base: 1_200_000, orden: pension(), monto: 600_000 },
    { caso: 'hasta el límite con poco saldo', base: 1_200_000, orden: pension({ saldo: 200_000 }), monto: 200_000 },
    { caso: 'monto ordenado con poco saldo', base: 4_000_000, orden: ordenado({ saldo: 200_000 }), monto: 200_000 },
  ])('$caso', ({ base, orden, monto }) => {
    expect(deId(conIndemnizacion(base, orden), 'a1')?.monto).toBe(monto);
  });

  it('lo que la ley no deja retener del monto ordenado queda pendiente y avisado', () => {
    const recibo = conIndemnizacion(1_200_000, ordenado());

    expect(deId(recibo, 'a1')).toMatchObject({ monto: 600_000, pendienteNoDescontado: 400_000 });
    expect(codigos(recibo)).toContain('embargo_excede_limite');
  });

  it('«lo que falta del mes» con la cuota cubierta no retiene ni deja pendiente, y lo explica', () => {
    const recibo = conIndemnizacion(4_000_000, pension({ enLaLiquidacion: 'lo_que_falta_del_mes' }));

    expect(deId(recibo, 'a1')).toBeUndefined();
    expect(recibo.avisos).toContainEqual({ codigo: 'cuota_del_mes_ya_cubierta', detalle: 'a1' });
  });

  it('con el saldo agotado no se dice que fue por la cuota', () => {
    const recibo = conIndemnizacion(4_000_000, pension({ enLaLiquidacion: 'lo_que_falta_del_mes', saldo: 0 }));

    expect(codigos(recibo)).not.toContain('cuota_del_mes_ya_cubierta');
  });

  it('con monto ordenado y parte de la cuota sin cubrir, retiene solo lo ordenado y avisa el faltante', () => {
    const recibo = conIndemnizacion(4_000_000, ordenado({ descontadoEnElMes: 110_000 }));

    expect(deId(recibo, 'a1')?.monto).toBe(1_000_000);
    expect(recibo.avisos).toContainEqual({ codigo: 'cuota_del_mes_con_faltante', detalle: 'a1', monto: '400.00' });
    expect(codigos(conIndemnizacion(4_000_000, ordenado()))).not.toContain('cuota_del_mes_con_faltante');
  });

  it('un embargo común hasta el límite toma su porcentaje aunque casi se haya cubierto la cuota del mes', () => {
    const orden = comun('c1', { forma: 'monto_mensual', cuota: 30_000, descontadoEnElMes: 25_000 });
    const vacaciones = [delSistema('vacaciones_compensadas', 100_000)];

    expect(deId(reciboCon(vacaciones, datosDe([orden])), 'c1')?.monto).toBe(35_000);
    const delMes = { ...orden, enLaLiquidacion: 'lo_que_falta_del_mes' as const };
    expect(deId(reciboCon(vacaciones, datosDe([delMes])), 'c1')?.monto).toBe(5_000);
  });
});
