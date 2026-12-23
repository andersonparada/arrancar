import { describe, expect, it } from 'vitest';
import type { RegimenDelMes } from '../regimen-de-la-empresa.js';
import { AVISO_DEL_ESTADO_ENTRE_AGENTES, valorarRetencionInformada } from './avisos-de-retenciones.js';
import { PeriodoDeAplicacionInvalido } from './errores-de-retenciones.js';
import { periodoEscogido, periodoPropuestoAlNacer } from './periodo-de-aplicacion.js';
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

  it('25: entre agentes, la del Estado y la de un cliente privado son indebidas; el ISR no cambia (V-3)', () => {
    const agente = regimen({ esAgenteDeRetencionIva: true });

    expect(valorarRetencionInformada('iva_sector_publico', agente)).toEqual({
      esIndebida: true,
      avisos: [AVISO_DEL_ESTADO_ENTRE_AGENTES],
    });
    expect(valorarRetencionInformada('iva_otro_agente', agente).esIndebida).toBe(true);
    expect(valorarRetencionInformada('isr_opcional_simplificado', agente).esIndebida).toBe(true);
  });

  it('26 (valoración): la de la tarjeta no lleva marca ni aviso; guardarla llega con CXC-5t', () => {
    const agente = regimen({ esAgenteDeRetencionIva: true });

    expect(valorarRetencionInformada('iva_tarjeta', agente)).toEqual({ esIndebida: false, avisos: [] });
  });

  it('una empresa agente y pequeño contribuyente recibe primero el aviso de su régimen', () => {
    const pequeno = regimen({ regimenIva: 'pequeno_contribuyente', regimenIsr: null, esAgenteDeRetencionIva: true });

    expect(valorarRetencionInformada('iva_sector_publico', pequeno).avisos).toEqual([
      expect.stringContaining('solo sufre la retención del 5 %'),
    ]);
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
