import { describe, expect, it } from 'vitest';
import type { AvisoDeRevisionDto } from '../../dto/periodo.dto.js';
import { motivoDeLosPendientes } from './motivo-de-los-pendientes.js';

const pendiente: AvisoDeRevisionDto = { codigo: 'ventas_sin_factura', mensaje: 'Falta una.', cantidad: 1 };

describe('declarar con facturas electrónicas pendientes', () => {
  it('sin pendientes de factura no pide ni guarda motivo', () => {
    const constancias: AvisoDeRevisionDto = { codigo: 'constancias_por_pedir', mensaje: 'Pídalas.', cantidad: 1 };

    expect(motivoDeLosPendientes([constancias], 'porque sí')).toBeNull();
  });

  it('con pendientes exige el motivo y lo guarda', () => {
    expect(() => motivoDeLosPendientes([pendiente], '  ')).toThrow('Para declarar así, escriba el motivo.');
    expect(motivoDeLosPendientes([pendiente], ' Las certifico en junio. ')).toBe('Las certifico en junio.');
  });

  it.each(['notas_en_tramite', 'notas_rechazadas_sin_decidir'] as const)(
    'las notas (%s) también lo piden',
    (codigo) => {
      expect(() => motivoDeLosPendientes([{ codigo, mensaje: 'Revise.', cantidad: 1 }], '')).toThrow('motivo');
    },
  );
});
