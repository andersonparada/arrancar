import { describe, expect, it } from 'vitest';
import type { RegimenDelMes } from '../regimen-de-la-empresa.js';
import { AVISO_ENTRE_AGENTES, valorarRetencionInformada } from './avisos-de-retenciones.js';
import { PeriodoDeAplicacionInvalido } from './errores-de-retenciones.js';
import { periodoAlAnotarLaConstancia, periodoEscogido, periodoPropuestoAlNacer } from './periodo-de-aplicacion.js';
import { estadoVisibleDe } from './retencion-recibida.js';

const regimen = (cambios: Partial<RegimenDelMes> = {}): RegimenDelMes => ({
  regimenIva: 'general',
  regimenIsr: 'utilidades',
  esAgenteDeRetencionIva: false,
  ...cambios,
});

describe('período de aplicación', () => {
  it('nace en el mes de la factura', () => {
    expect(periodoPropuestoAlNacer('2026-03-17')).toBe('2026-03-01');
  });

  it('el IVA de un agente y el 5 % toman el mes de la constancia; el ISR y la factura especial conservan el suyo', () => {
    const propia = { periodoDeAplicacion: '2026-03-01' };

    expect(periodoAlAnotarLaConstancia({ ...propia, regla: 'iva_otro_agente' }, '2026-05-20')).toBe('2026-05-01');
    expect(periodoAlAnotarLaConstancia({ ...propia, regla: 'iva_pequeno_contribuyente' }, '2026-05-20')).toBe(
      '2026-05-01',
    );
    expect(periodoAlAnotarLaConstancia({ ...propia, regla: 'isr_opcional_simplificado' }, '2026-05-20')).toBe(
      '2026-03-01',
    );
    expect(periodoAlAnotarLaConstancia({ ...propia, regla: 'iva_factura_especial' }, '2026-05-20')).toBe('2026-03-01');
  });

  it('el período escogido a mano se lleva al día uno y exige una fecha', () => {
    expect(periodoEscogido('2026-07-19')).toBe('2026-07-01');
    expect(() => periodoEscogido('julio')).toThrow(PeriodoDeAplicacionInvalido);
  });
});

describe('retención informada: indebida y avisos', () => {
  it('la que cuadra con el régimen no lleva marca ni aviso', () => {
    expect(valorarRetencionInformada('iva_otro_agente', regimen())).toEqual({ esIndebida: false, avisos: [] });
    const opcional = regimen({ regimenIsr: 'opcional_simplificado' });
    expect(valorarRetencionInformada('isr_opcional_simplificado', opcional)).toEqual({ esIndebida: false, avisos: [] });
  });

  it('el ISR a una empresa sobre utilidades (o exenta) es indebida', () => {
    for (const regimenIsr of ['utilidades', 'exento'] as const) {
      const valoracion = valorarRetencionInformada('isr_opcional_simplificado', regimen({ regimenIsr }));
      expect(valoracion.esIndebida).toBe(true);
      expect(valoracion.avisos[0]).toContain('opcional simplificado');
    }
  });

  it('el 5 % a quien no es pequeño contribuyente y el IVA general a un pequeño contribuyente son indebidas', () => {
    expect(valorarRetencionInformada('iva_pequeno_contribuyente', regimen()).esIndebida).toBe(true);
    const pequeno = regimen({ regimenIva: 'pequeno_contribuyente', regimenIsr: null });
    expect(valorarRetencionInformada('iva_sector_publico', pequeno).esIndebida).toBe(true);
    expect(valorarRetencionInformada('iva_pequeno_contribuyente', pequeno).esIndebida).toBe(false);
  });

  it('entre agentes: el sector público y la tarjeta solo llevan el aviso (V-3), las demás son indebidas', () => {
    const agente = regimen({ esAgenteDeRetencionIva: true });

    expect(valorarRetencionInformada('iva_sector_publico', agente)).toEqual({
      esIndebida: false,
      avisos: [AVISO_ENTRE_AGENTES],
    });
    expect(valorarRetencionInformada('iva_tarjeta', agente)).toEqual({
      esIndebida: false,
      avisos: [AVISO_ENTRE_AGENTES],
    });
    expect(valorarRetencionInformada('iva_otro_agente', agente).esIndebida).toBe(true);
    expect(valorarRetencionInformada('isr_opcional_simplificado', agente).esIndebida).toBe(true);
  });
});

describe('estado visible', () => {
  const base = { estado: 'vigente', constanciaId: null, descontadaEn: null, origen: 'calculada' } as const;

  it('se deduce de las columnas: esperada, informada, descontada, con constancia o anulada', () => {
    expect(estadoVisibleDe(base)).toBe('esperada');
    expect(estadoVisibleDe({ ...base, origen: 'informada' })).toBe('informada');
    expect(estadoVisibleDe({ ...base, descontadaEn: '2026-04-01' })).toBe('descontada');
    expect(estadoVisibleDe({ ...base, descontadaEn: '2026-04-01', constanciaId: 'c' })).toBe('con_constancia');
    expect(estadoVisibleDe({ ...base, estado: 'anulada' })).toBe('anulada');
  });
});
