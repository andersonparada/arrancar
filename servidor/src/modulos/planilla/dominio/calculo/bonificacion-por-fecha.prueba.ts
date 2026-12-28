import { describe, expect, it } from 'vitest';
import { diasDeJornal, entradaDeJornalero, montoDe, novedadDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import type { AsuetoDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import { NADA_PAGADO } from './ya-pagado.js';

/**
 * BONI-1, cuentas a mano: semana del lunes 2 al domingo 8 de marzo de 2026, jornal de Q128.00 (Q16.00 la hora) y
 * bonificación de Q250.00 al mes, es decir Q8.3333 por fecha.
 */
const asueto = (fecha: string, medioDia = false): AsuetoDeCalculo => ({
  fecha,
  medioDia,
  minimoDiario: null,
  nombre: 'Asueto',
  aplicaA: 'todos',
  origen: 'ley',
});

const conRecargo = (fecha: string, cantidad = '8.00', precio?: string) =>
  novedadDe({
    fecha,
    clase: 'horas_en_descanso_o_asueto',
    conceptoId: 'trabajo_en_descanso_o_asueto',
    cantidad,
    ...(precio && { precio }),
  });

function semana(novedades: NovedadDeCalculo[], cambios: Partial<EntradaDeCalculo> = {}) {
  const entrada = entradaDeJornalero({ novedades, ...cambios });
  return reciboDe({
    ...entrada,
    tramos: entrada.tramos.map((tramo) => ({
      ...tramo,
      condicion: { ...tramo.condicion, salarioBase: 12_800 },
      asignados: tramo.asignados.filter(({ concepto }) => concepto.claveDeSistema !== 'jornal'),
    })),
  });
}

const cifras = (recibo: ReturnType<typeof semana>) => ({
  asueto: montoDe(recibo, 'ASUETO'),
  septimo: montoDe(recibo, 'SEPTIMO'),
  recargo: montoDe(recibo, 'TRAB_DESCANSO'),
  diasPagados: recibo.diasPagados,
  bonificacion: montoDe(recibo, 'BONIF_INCENTIVO'),
});

/** Lunes, martes, jueves, viernes y sábado: el miércoles 4 es el asueto. */
const cincoDias = () => [...diasDeJornal(2), ...diasDeJornal(3, '2026-03-05')];
const conAsueto = { asuetos: [asueto('2026-03-04')] };

describe('una bonificación por fecha y el recargo del asueto y del descanso', () => {
  it('una semana sin asueto ni trabajo en descanso no cambia: 6 días y el séptimo', () => {
    expect(cifras(semana(diasDeJornal(6)))).toMatchObject({ septimo: 12_800, bonificacion: 5833, diasPagados: '7.00' });
  });

  it('asueto no trabajado: Q128.00 de asueto y 7 fechas', () => {
    expect(cifras(semana(cincoDias(), conAsueto))).toMatchObject({ asueto: 12_800, bonificacion: 5833 });
  });

  it('asueto trabajado: Q192.00 aparte, entra en el séptimo (Q160.00) y sigue una sola bonificación', () => {
    const recibo = semana([...cincoDias(), conRecargo('2026-03-04')], conAsueto);

    expect(cifras(recibo)).toEqual({
      asueto: 12_800,
      septimo: 16_000,
      recargo: 19_200,
      diasPagados: '7.00',
      bonificacion: 5833,
    });
  });

  it('el asueto anotado como día común, todavía sin resolver, no da dos bonificaciones', () => {
    const recibo = semana(diasDeJornal(6), conAsueto);

    expect(cifras(recibo)).toMatchObject({ asueto: 12_800, diasPagados: '7.00', bonificacion: 5833 });
  });

  it('el descanso anotado como día común tampoco; si descansó otro día, son dos fechas', () => {
    const comun = semana(diasDeJornal(7));
    const movido = diasDeJornal(7).map((d) => (d.fecha === '2026-03-08' ? { ...d, descansoMovidoA: '2026-03-07' } : d));

    expect(comun.diasPagados).toBe('7.00');
    expect(semana(movido).diasPagados).toBe('8.00');
  });

  it('asueto que cae en domingo: cobra asueto y séptimo, y una bonificación de esa fecha', () => {
    const enDomingo = { asuetos: [asueto('2026-03-08')] };

    expect(cifras(semana(diasDeJornal(6), enDomingo))).toMatchObject({
      asueto: 12_800,
      septimo: 12_800,
      diasPagados: '7.00',
    });
    expect(semana([...diasDeJornal(6), conRecargo('2026-03-08')], enDomingo).diasPagados).toBe('7.00');
  });

  it('quien solo trabajó su descanso y no cobra séptimo recibe una bonificación; media jornada, media', () => {
    expect(cifras(semana([conRecargo('2026-03-08')]))).toMatchObject({
      septimo: 0,
      recargo: 19_200,
      diasPagados: '1.00',
      bonificacion: 833,
    });
    expect(semana([conRecargo('2026-03-08', '4.00')]).diasPagados).toBe('0.50');
  });

  it('medio asueto: la mañana común y la tarde con recargo (4 h, Q96.00) son una fecha', () => {
    const medio = { asuetos: [asueto('2026-03-04', true)] };
    const manana = novedadDe({ fecha: '2026-03-04', cantidad: '0.50' });
    const recibo = semana([...cincoDias(), manana, conRecargo('2026-03-04', '4.00')], medio);

    expect(cifras(recibo)).toMatchObject({ asueto: 6400, recargo: 9600, diasPagados: '7.00' });
  });

  it('a destajo, lo producido (Q200.00) entre sus horas paga Q300.00', () => {
    const recibo = semana([...diasDeJornal(6), conRecargo('2026-03-08', '8.00', '25.0000')]);

    expect(montoDe(recibo, 'TRAB_DESCANSO')).toBe(30_000);
  });

  it('el mes con la bonificación ya pagada no pasa de Q250.00', () => {
    const recibo = semana(diasDeJornal(6), { aplicadoEnElMes: new Map([['bonificacion_incentivo', 24_000]]) });

    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(1000);
  });

  describe('ordinaria y complementaria suman lo mismo que todo junto', () => {
    /** Lo que la planilla aprobada deja como ya pagado, tomado de sus líneas. */
    const pagadoPor = (ordinaria: ReturnType<typeof semana>, novedades: NovedadDeCalculo[]) => {
      const delTipo = (clave: string) => ordinaria.lineas.filter((linea) => linea.claveDeSistema === clave);
      return {
        ...NADA_PAGADO,
        novedades,
        septimo: new Map(
          delTipo('septimo_dia').map((l) => [l.semanaDesde!, { monto: l.monto, laborados: l.cantidad! }]),
        ),
        asueto: new Map(delTipo('asueto_pagado').map((l) => [l.semanaDesde!, l.monto])),
      };
    };

    function suma(primero: NovedadDeCalculo[], despues: NovedadDeCalculo[], cambios: Partial<EntradaDeCalculo> = {}) {
      const ordinaria = semana(primero, cambios);
      const yaPagado = pagadoPor(ordinaria, primero);
      const complementaria = semana(despues, { ...cambios, complementaria: true, yaPagado });
      return {
        junto: Number(semana([...primero, ...despues], cambios).diasPagados),
        porPartes: Number(ordinaria.diasPagados) + Number(complementaria.diasPagados),
      };
    }

    const sabado = diasDeJornal(1, '2026-03-07');

    it('lunes a viernes y domingo con recargo; luego el sábado olvidado: 7 días', () => {
      const { junto, porPartes } = suma([...diasDeJornal(5), conRecargo('2026-03-08')], sabado);

      expect(junto).toBe(7);
      expect(porPartes).toBeCloseTo(7, 1);
    });

    it('solo el domingo con recargo y luego lunes a sábado: 7 días', () => {
      const { junto, porPartes } = suma([conRecargo('2026-03-08')], diasDeJornal(6));

      expect(junto).toBe(7);
      expect(porPartes).toBeCloseTo(7, 1);
    });

    it('asueto en domingo ya pagado; el día olvidado no vuelve a sumar ese domingo', () => {
      const enDomingo = { asuetos: [asueto('2026-03-08')] };

      const { junto, porPartes } = suma(diasDeJornal(5), sabado, enDomingo);

      expect(porPartes).toBeCloseTo(junto, 1);
    });

    it('el asueto ya pagado y luego anotado como día común no suma otra', () => {
      const { junto, porPartes } = suma(diasDeJornal(2), diasDeJornal(1, '2026-03-04'), conAsueto);

      expect(porPartes).toBeCloseTo(junto, 1);
    });
  });
});
