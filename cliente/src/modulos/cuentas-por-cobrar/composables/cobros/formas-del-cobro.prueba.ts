import { describe, expect, it } from 'vitest';
import { formaInicial, formasDisponibles, mediosDeLaForma } from './formas-del-cobro';

describe('formas del cobro', () => {
  it('el depósito solo con Bancos y el directo solo con su permiso; solo retenciones siempre', () => {
    expect(formasDisponibles({ bancosActivo: true, puedeCobrarDirecto: true }).map(({ valor }) => valor)).toEqual([
      'deposito',
      'directo',
      'solo_retenciones',
    ]);
    expect(formasDisponibles({ bancosActivo: false, puedeCobrarDirecto: false }).map(({ valor }) => valor)).toEqual([
      'solo_retenciones',
    ]);
  });

  it('abre con la primera forma que se ofrece', () => {
    expect(formaInicial({ bancosActivo: false, puedeCobrarDirecto: true })).toBe('directo');
  });

  it('los medios salen por nombre y solo retenciones no tiene', () => {
    expect(mediosDeLaForma('directo').map(({ texto }) => texto)).toEqual([
      'Cheque',
      'Efectivo',
      'Tarjeta',
      'Transferencia',
    ]);
    expect(mediosDeLaForma('deposito').map(({ valor }) => valor)).not.toContain('tarjeta');
    expect(mediosDeLaForma('solo_retenciones')).toEqual([]);
  });
});
