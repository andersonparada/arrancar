import { describe, expect, it } from 'vitest';
import {
  DiasComunesSinResolver,
  faltaDeLoPagado,
  faltaDelRecargo,
  hayQuePagarConRecargo,
  horasConRecargo,
  pagadoQueLlevaRecargo,
  parteComun,
} from './dias-comunes-en-descanso.js';

const dias = (cantidad: string) => ({ clase: 'dias' as const, cantidad, parteDelDia: null });
const unidades = { clase: 'unidades' as const, cantidad: '100.00', parteDelDia: null };

describe('día común en asueto o descanso', () => {
  it('cuenta los días y las unidades, nunca las horas extra ni más de un día', () => {
    const extra = { clase: 'horas' as const, cantidad: '2.00', parteDelDia: null };

    expect(parteComun([dias('0.50'), extra], 'si')).toBe(5000);
    expect(parteComun([dias('1.00'), unidades], 'si')).toBe(10_000);
    expect(parteComun([extra], 'si')).toBe(0);
  });

  it('el 24 y el 31 de diciembre hasta medio día es común; unas unidades sin parte no se marcan', () => {
    expect(hayQuePagarConRecargo('mas_de_medio_dia', parteComun([dias('0.50')], 'mas_de_medio_dia'))).toBe(false);
    expect(hayQuePagarConRecargo('mas_de_medio_dia', parteComun([dias('1.00')], 'mas_de_medio_dia'))).toBe(true);
    expect(hayQuePagarConRecargo('mas_de_medio_dia', parteComun([unidades], 'mas_de_medio_dia'))).toBe(false);
  });

  it('las horas salen de la jornada: el día entero, la mitad y la tarde del medio asueto', () => {
    expect(horasConRecargo('si', 10_000, 800)).toBe(800);
    expect(horasConRecargo('si', 5000, 800)).toBe(400);
    expect(horasConRecargo('mas_de_medio_dia', 10_000, 800)).toBe(400);
  });

  it('lo pagado de menos es la mitad de lo pagado como común: Q128.00 dejan Q64.00; la tarde del 24, Q32.00', () => {
    expect(faltaDelRecargo('128.00', 'si', 10_000)).toBe(6400);
    expect(faltaDelRecargo('128.00', 'mas_de_medio_dia', 10_000)).toBe(3200);
  });

  it('al aprobar dice quiénes y cuándo, sin alargar la lista', () => {
    const pendientes = ['Ana', 'Beto', 'Carla', 'Delia', 'Elmer', 'Fito', 'Gil'].map((nombre) => ({
      nombre,
      fecha: '2026-12-08',
    }));

    expect(new DiasComunesSinResolver(pendientes).message).toContain('Ana (08/12/2026)');
    expect(new DiasComunesSinResolver(pendientes).message).toContain('y 2 más');
  });
});

describe('lo pagado que lleva recargo', () => {
  const dia = { clase: 'dias' as const, cantidad: '1.00', parteDelDia: null, pagado: '128.00' };
  const cajas = { clase: 'unidades' as const, cantidad: '100', parteDelDia: null, pagado: '200.00' };

  it('en un medio asueto aparta la mañana: Q64.00 + Q200.00 llevan recargo y faltan Q132.00', () => {
    expect(pagadoQueLlevaRecargo([dia, cajas], 'mas_de_medio_dia')).toBe(26_400);
    expect(faltaDeLoPagado([dia, cajas], 'mas_de_medio_dia', 10_000)).toBe(13_200);
  });

  it('en un descanso lleva recargo todo lo pagado', () => {
    expect(pagadoQueLlevaRecargo([dia, cajas], 'si')).toBe(32_800);
    expect(faltaDeLoPagado([dia], 'si', 10_000)).toBe(6_400);
  });
});
