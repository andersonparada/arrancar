import { describe, expect, it } from 'vitest';
import type { ReglaDeRetencion } from '../../servicios/retenciones.api';
import { mesDeLaRegla, mesesDe, nombreDelMes, type ReglasDelMes } from './mes-de-la-retencion';
import { retencionRecibida } from './retenciones.soporte';

const reglas: ReglasDelMes = { privados: 'factura', sectorPublico: 'constancia' };
const invertidas: ReglasDelMes = { privados: 'constancia', sectorPublico: 'factura' };

describe('el mes de la regla (la misma tabla que el servidor)', () => {
  const casos: [ReglaDeRetencion, string, string][] = [
    ['iva_exportador_agropecuario', 'factura', 'constancia'],
    ['iva_exportador', 'factura', 'constancia'],
    ['iva_contribuyente_especial', 'factura', 'constancia'],
    ['iva_otro_agente', 'factura', 'constancia'],
    ['iva_sector_publico', 'constancia', 'factura'],
    ['iva_pequeno_contribuyente', 'constancia', 'constancia'],
    ['isr_opcional_simplificado', 'el_suyo', 'el_suyo'],
    ['iva_factura_especial', 'el_suyo', 'el_suyo'],
    ['isr_factura_especial', 'el_suyo', 'el_suyo'],
  ];

  it.each(casos)('%s', (regla, conUnas, conLasOtras) => {
    const retencion = retencionRecibida({ regla });
    expect(mesDeLaRegla(retencion, reglas)).toBe(conUnas);
    expect(mesDeLaRegla(retencion, invertidas)).toBe(conLasOtras);
  });

  it('sin documento (saldo inicial) es el de la constancia; sin opción recibida, ninguno', () => {
    expect(mesDeLaRegla(retencionRecibida({ documentoId: null }), reglas)).toBe('constancia');
    expect(mesDeLaRegla(retencionRecibida(), { privados: null, sectorPublico: null })).toBeNull();
  });
});

describe('los meses posibles', () => {
  it('el de la factura sale de su fecha y el de la constancia nunca es anterior', () => {
    const retencion = retencionRecibida({ fechaDelDocumento: '2026-11-28' });
    expect(mesesDe(retencion, '2026-12-12', reglas)).toMatchObject({
      deLaFactura: '2026-11-01',
      deLaConstancia: '2026-12-01',
      deLaRegla: '2026-11-01',
    });
    expect(mesesDe(retencion, '2026-10-30', reglas).deLaConstancia).toBe('2026-11-01');
  });

  it('escribe el año solo cuando hay años distintos', () => {
    expect(nombreDelMes('2026-11-01', ['2026-12-01'])).toBe('noviembre');
    expect(nombreDelMes('2026-12-01', ['2027-01-01'])).toBe('diciembre de 2026');
  });
});
