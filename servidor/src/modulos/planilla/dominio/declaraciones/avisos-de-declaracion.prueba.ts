import { describe, expect, it } from 'vitest';
import {
  avisoDeIgssPendiente,
  avisoDeIsrConDiferencia,
  avisoDeIsrPendiente,
  avisosDelResumen,
  mesAnteriorA,
  primerDiaDelMes,
  yaCorrespondeAvisar,
} from './avisos-de-declaracion.js';

describe('los meses', () => {
  it('el mes anterior cruza el cambio de año', () => {
    expect(mesAnteriorA('2026-03-15')).toBe('2026-02-01');
    expect(mesAnteriorA('2026-01-02')).toBe('2025-12-01');
  });

  it('el primer día del mes', () => {
    expect(primerDiaDelMes('2026-03-27')).toBe('2026-03-01');
  });

  it('el aviso corresponde desde el día configurado', () => {
    expect(yaCorrespondeAvisar('2026-03-14', 15)).toBe(false);
    expect(yaCorrespondeAvisar('2026-03-15', 15)).toBe(true);
    expect(yaCorrespondeAvisar('2026-03-30', 15)).toBe(true);
  });
});

describe('lo que se revisa antes de presentar', () => {
  it('avisa de afiliados sin número y de planillas sin aprobar, solo si los hay', () => {
    expect(avisosDelResumen({ afiliadosSinNumero: 0, planillasSinAprobar: 0 })).toEqual([]);
    expect(avisosDelResumen({ afiliadosSinNumero: 2, planillasSinAprobar: 1 })).toEqual([
      { codigo: 'afiliacion_sin_numero', detalle: '2' },
      { codigo: 'planillas_sin_aprobar', detalle: '1' },
    ]);
  });
});

describe('la declaración del IGSS pendiente', () => {
  const base = { hoy: '2026-03-15', diaDeAviso: 15, trabajadoresDelMesAnterior: 4, estado: null } as const;

  it('avisa desde el día configurado si el mes anterior no se presentó', () => {
    expect(avisoDeIgssPendiente(base)).toEqual({ codigo: 'declaracion_igss_pendiente', detalle: '2026-02-01' });
    expect(avisoDeIgssPendiente({ ...base, estado: 'preparada' })).not.toBeNull();
    expect(avisoDeIgssPendiente({ ...base, estado: 'anulada' })).not.toBeNull();
    expect(avisoDeIgssPendiente({ ...base, estado: 'presentada' })).not.toBeNull();
  });

  it('no avisa antes del día, con el mes pagado, ni si no había nada que declarar', () => {
    expect(avisoDeIgssPendiente({ ...base, hoy: '2026-03-14' })).toBeNull();
    expect(avisoDeIgssPendiente({ ...base, estado: 'pagada' })).toBeNull();
    expect(avisoDeIgssPendiente({ ...base, trabajadoresDelMesAnterior: 0 })).toBeNull();
  });
});

describe('el ISR retenido pendiente', () => {
  const base = { hoy: '2026-03-05', diaDeAviso: 5, retenidoCentavos: 40000, conPago: false };

  it('avisa desde el día configurado si el mes anterior retuvo y no tiene pago', () => {
    expect(avisoDeIsrPendiente(base)).toEqual({ codigo: 'isr_retenido_pendiente', detalle: '2026-02-01' });
  });

  it('no avisa sin retención, con pago ni antes del día', () => {
    expect(avisoDeIsrPendiente({ ...base, retenidoCentavos: 0 })).toBeNull();
    expect(avisoDeIsrPendiente({ ...base, conPago: true })).toBeNull();
    expect(avisoDeIsrPendiente({ ...base, hoy: '2026-03-04' })).toBeNull();
  });
});

describe('el ISR pagado que ya no coincide', () => {
  it('avisa cuando lo retenido del mes cambió después de pagarlo, en más o en menos', () => {
    const base = { mes: '2026-02-01', retenidoCentavos: 40000, pagadoCentavos: 40000 };
    expect(avisoDeIsrConDiferencia(base)).toBeNull();
    expect(avisoDeIsrConDiferencia({ ...base, retenidoCentavos: 45000 })).toEqual({
      codigo: 'isr_pagado_de_menos',
      detalle: '2026-02-01',
    });
    expect(avisoDeIsrConDiferencia({ ...base, retenidoCentavos: 0 })?.codigo).toBe('isr_pagado_de_mas');
  });
});
