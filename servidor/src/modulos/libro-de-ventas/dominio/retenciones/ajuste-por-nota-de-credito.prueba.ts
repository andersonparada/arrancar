import { describe, expect, it } from 'vitest';
import {
  ajustarPorNotasDeCredito,
  AVISO_DE_RETENCION_YA_DESCONTADA,
  montoProporcional,
  motivoDeLaNotaDeCredito,
} from './ajuste-por-nota-de-credito.js';
import { nuevaRetencion, type RetencionRecibida } from './retencion-recibida.js';

const MOTIVO = 'Ajuste por la nota de crédito N-1';

const retencion = (cambios: Partial<RetencionRecibida> = {}): RetencionRecibida => ({
  ...nuevaRetencion(
    { regla: 'iva_otro_agente', base: 120_000, porcentaje: 1500, monto: 18_000 },
    {
      empresaId: 'empresa',
      documentoId: 'factura',
      clienteId: 'cliente',
      origen: 'calculada',
      fechaDelDocumento: '2026-03-15',
      periodoDeAplicacion: '2026-03-01',
    },
  ),
  ...cambios,
});

describe('montoProporcional', () => {
  it('original × (total − notas) ÷ total, redondeado al centavo', () => {
    expect(montoProporcional(18_000, { total: 1_120_000, notasDeCredito: 560_000 })).toBe(9_000);
    expect(montoProporcional(10_000, { total: 30_000, notasDeCredito: 10_000 })).toBe(6_667);
  });

  it('sin notas queda igual, y con notas por todo el total queda en cero', () => {
    expect(montoProporcional(18_000, { total: 1_120_000, notasDeCredito: 0 })).toBe(18_000);
    expect(montoProporcional(18_000, { total: 1_120_000, notasDeCredito: 1_120_000 })).toBe(0);
  });
});

describe('ajustarPorNotasDeCredito', () => {
  const factura = { total: 1_120_000, notasDeCredito: 560_000, motivo: MOTIVO };

  it('ajusta la retención en proporción y deja el motivo de la nota', () => {
    const original = retencion();

    const { cambios, avisos } = ajustarPorNotasDeCredito([original], factura);

    expect(cambios).toEqual([{ retencionId: original.id, monto: 9_000, motivoDelAjuste: MOTIVO }]);
    expect(avisos).toEqual([]);
  });

  it('parte siempre del monto de antes de las notas, así que dos notas no se encadenan mal', () => {
    const ajustada = retencion({ monto: 9_000, montoAntesDeNotas: 18_000, motivoDelAjuste: MOTIVO });

    const { cambios } = ajustarPorNotasDeCredito([ajustada], { ...factura, notasDeCredito: 840_000 });

    expect(cambios[0]?.monto).toBe(4_500);
  });

  it('al quedar sin notas vigentes la retención vuelve a su monto y se le quita el motivo', () => {
    const ajustada = retencion({ monto: 9_000, montoAntesDeNotas: 18_000, motivoDelAjuste: MOTIVO });

    const { cambios } = ajustarPorNotasDeCredito([ajustada], { ...factura, notasDeCredito: 0 });

    expect(cambios).toEqual([{ retencionId: ajustada.id, monto: 18_000, motivoDelAjuste: null }]);
  });

  it('no toca la que ya tiene constancia, la anulada ni la de la factura especial', () => {
    const conConstancia = retencion({ constanciaId: 'constancia' });
    const anulada = retencion({ estado: 'anulada' });
    const especial = retencion({ regla: 'iva_factura_especial', impuesto: 'iva' });

    const { cambios, avisos } = ajustarPorNotasDeCredito([conConstancia, anulada, especial], factura);

    expect(cambios).toEqual([]);
    expect(avisos).toEqual([]);
  });

  it('no toca la descontada sin constancia, pero avisa que pida la constancia por lo descontado', () => {
    const descontada = retencion({ descontadaEn: '2026-04-02', cobroId: 'cobro' });

    const { cambios, avisos } = ajustarPorNotasDeCredito([descontada], factura);

    expect(cambios).toEqual([]);
    expect(avisos).toEqual([AVISO_DE_RETENCION_YA_DESCONTADA]);
  });

  it('si nada cambia no devuelve cambios (repetir el cálculo es inofensivo)', () => {
    const ajustada = retencion({ monto: 9_000, montoAntesDeNotas: 18_000, motivoDelAjuste: MOTIVO });

    expect(ajustarPorNotasDeCredito([ajustada], factura).cambios).toEqual([]);
  });
});

describe('motivoDeLaNotaDeCredito', () => {
  it('lleva la serie y el número de la nota', () => {
    expect(motivoDeLaNotaDeCredito({ serie: 'N', numero: '1' })).toBe('Ajuste por la nota de crédito N-1');
    expect(motivoDeLaNotaDeCredito({ serie: null, numero: '7' })).toBe('Ajuste por la nota de crédito 7');
  });
});
