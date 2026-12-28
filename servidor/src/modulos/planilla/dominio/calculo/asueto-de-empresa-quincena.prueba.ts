/**
 * El caso de Eva (QA-14): quincena del 1 al 15 de diciembre de 2026, jornal de Q128.00, con dos asuetos de la empresa (el
 * 8 entero y el 11 medio). Antes recibía Q1,942.75 o menos; debe recibir Q2,022.28.
 */
import { describe, expect, it } from 'vitest';
import { asuetosDeLaPersona, type AsuetoConcedido } from '../asuetos-por-fiesta-local.js';
import { diasEn } from './dia-de-descanso.soporte.js';
import {
  asignadoDe,
  CONDICION_DE_JORNAL,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo } from './entrada.js';

const QUINCENA = { desde: '2026-12-01', hasta: '2026-12-15' };

const unico = (fecha: string, medioDia = false): AsuetoConcedido => ({
  localidadId: null,
  nombre: 'Asueto de la empresa',
  repeticion: 'unica',
  mes: null,
  dia: null,
  fecha,
  medioDia,
});

const asuetosDe = (...deLaEmpresa: AsuetoConcedido[]) =>
  asuetosDeLaPersona([], { localidadId: 'finca', fiestas: [], deLaEmpresa, periodo: QUINCENA }).map((asueto) => ({
    ...asueto,
    minimoDiario: null,
  }));

const trabajados = (...dias: number[]) => diasEn(...dias.map((dia) => `2026-12-${String(dia).padStart(2, '0')}`));

const recibo = (asuetos: ReturnType<typeof asuetosDe>, propias: NovedadDeCalculo[]) =>
  reciboDe({
    ...entradaDeJornalero({
      periodo: QUINCENA,
      fechaAncla: '2026-01-05',
      tramos: [tramoDe(QUINCENA, { ...CONDICION_DE_JORNAL, salarioBase: 12_800 }, [asignadoDe('jornal')])],
      novedades: [...trabajados(1, 2, 3, 4, 5, 7, 9, 10, 12, 14, 15), ...propias],
      novedadesPrevias: diasEn('2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28'),
      asuetos,
    }),
    periodicidad: 'quincenal',
  });

describe('quincena con asuetos de la empresa', () => {
  it('paga el día y el medio día, los cuenta para el séptimo y da una bonificación por fecha', () => {
    const medioDia = novedadDe({ fecha: '2026-12-11', cantidad: '0.50' });
    const lineas = recibo(asuetosDe(unico('2026-12-08'), unico('2026-12-11', true)), [medioDia]);

    expect(montoDe(lineas, 'ASUETO')).toBe(19_200);
    expect(montoDe(lineas, 'JORNAL')).toBe(147_200);
    expect(montoDe(lineas, 'SEPTIMO')).toBe(23_467);
    expect(montoDe(lineas, 'BONIF_INCENTIVO')).toBe(12_361);
  });

  it('uno trabajado con recargo, uno libre y uno en domingo: Q2,374.28 en total', () => {
    const trabajado = novedadDe({
      fecha: '2026-12-08',
      clase: 'horas_en_descanso_o_asueto',
      conceptoId: 'trabajo_en_descanso_o_asueto',
      cantidad: '8.00',
    });
    const lineas = recibo(asuetosDe(unico('2026-12-08'), unico('2026-12-11'), unico('2026-12-13')), [trabajado]);

    expect(montoDe(lineas, 'JORNAL')).toBe(140_800);
    expect(montoDe(lineas, 'ASUETO')).toBe(38_400);
    expect(montoDe(lineas, 'TRAB_DESCANSO')).toBe(19_200);
    expect(montoDe(lineas, 'SEPTIMO')).toBe(26_667);
    expect(montoDe(lineas, 'BONIF_INCENTIVO')).toBe(12_361);
  });
});
