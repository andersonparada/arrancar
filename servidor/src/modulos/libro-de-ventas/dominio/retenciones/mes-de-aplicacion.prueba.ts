import { describe, expect, it } from 'vitest';
import { PeriodoDeAplicacionInvalido } from './errores-de-retenciones.js';
import type { ReglasDelMes } from './mes-de-aplicacion.js';
import { exigirNoAntesDeLaFactura, mesesPosibles, periodoQueBloquea } from './periodo-de-aplicacion.js';
import { destinosDeIva } from './plan-de-la-constancia.js';
import type { ReglaDeRetencion } from './reglas-de-retencion.js';
import { nuevaRetencion } from './retencion-recibida.js';

const CON_FACTURA: ReglasDelMes = { privados: 'factura', sectorPublico: 'constancia' };
const CON_CONSTANCIA: ReglasDelMes = { privados: 'constancia', sectorPublico: 'constancia' };

const retencion = (regla: ReglaDeRetencion, fecha: string, documentoId: string | null = 'd') =>
  nuevaRetencion(
    { regla, base: 120_000, porcentaje: 1500, monto: 18_000 },
    {
      empresaId: 'e',
      documentoId,
      clienteId: 'c',
      origen: documentoId ? 'calculada' : 'saldo_inicial',
      fechaDelDocumento: fecha,
      periodoDeAplicacion: `${fecha.slice(0, 7)}-01`,
    },
  );

/** El mes que propone cada opción de los clientes privados. */
const propuestos = (regla: ReglaDeRetencion, factura: string, constancia: string) =>
  [CON_FACTURA, CON_CONSTANCIA].map((reglas) => mesesPosibles(retencion(regla, factura), constancia, reglas).deLaRegla);

describe('mes en que se resta, según la regla', () => {
  it.each([
    {
      caso: '1: mismo mes',
      regla: 'iva_otro_agente',
      factura: '2026-11-10',
      constancia: '2026-11-20',
      esperados: ['2026-11-01', '2026-11-01'],
    },
    {
      caso: '2: meses distintos',
      regla: 'iva_otro_agente',
      factura: '2026-11-28',
      constancia: '2026-12-12',
      esperados: ['2026-11-01', '2026-12-01'],
    },
    {
      caso: '4: cambio de año',
      regla: 'iva_otro_agente',
      factura: '2026-12-15',
      constancia: '2027-01-20',
      esperados: ['2026-12-01', '2027-01-01'],
    },
    {
      caso: '7: exportador agropecuario',
      regla: 'iva_exportador_agropecuario',
      factura: '2026-11-28',
      constancia: '2026-12-12',
      esperados: ['2026-11-01', '2026-12-01'],
    },
    {
      caso: '8: pequeño contribuyente',
      regla: 'iva_pequeno_contribuyente',
      factura: '2026-11-28',
      constancia: '2026-12-10',
      esperados: ['2026-12-01', '2026-12-01'],
    },
    {
      caso: '9: ISR',
      regla: 'isr_opcional_simplificado',
      factura: '2026-03-25',
      constancia: '2026-04-03',
      esperados: ['2026-03-01', '2026-03-01'],
    },
    {
      caso: 'constancia anterior a la factura',
      regla: 'iva_exportador',
      factura: '2026-04-02',
      constancia: '2026-03-30',
      esperados: ['2026-04-01', '2026-04-01'],
    },
  ] as const)('$caso', ({ regla, factura, constancia, esperados }) => {
    expect(propuestos(regla, factura, constancia)).toEqual(esperados);
  });

  it('6: al Estado, la constancia aunque los privados usen la factura; con su opción en factura, la factura', () => {
    const estado = retencion('iva_sector_publico', '2026-02-10');

    expect(mesesPosibles(estado, '2026-05-18', CON_FACTURA).deLaRegla).toBe('2026-05-01');
    expect(mesesPosibles(estado, '2026-05-18', { ...CON_FACTURA, sectorPublico: 'factura' }).deLaRegla).toBe(
      '2026-02-01',
    );
  });

  it('13: la de saldo inicial propone la constancia con cualquier opción y admite el de su factura', () => {
    const saldo = retencion('iva_otro_agente', '2026-12-15', null);

    expect(mesesPosibles(saldo, '2027-01-20', CON_FACTURA)).toEqual({
      deLaFactura: '2026-12-01',
      deLaConstancia: '2027-01-01',
      deLaRegla: '2027-01-01',
    });
  });

  it('5: facturas de varios meses, cada una al de la suya o todas al de la constancia', () => {
    const dos = [retencion('iva_otro_agente', '2026-03-10'), retencion('iva_otro_agente', '2026-04-10')];
    const meses = (reglas: ReglasDelMes) =>
      destinosDeIva(dos, { fecha: '2026-04-30', escogido: {} }, reglas).map((d) => d.periodo);

    expect(meses(CON_FACTURA)).toEqual(['2026-03-01', '2026-04-01']);
    expect(meses(CON_CONSTANCIA)).toEqual(['2026-04-01', '2026-04-01']);
  });

  it('12: nunca antes del mes de la factura, con el texto del mes', () => {
    const una = retencion('iva_otro_agente', '2026-11-28');

    expect(() => exigirNoAntesDeLaFactura(una, '2026-10-01')).toThrow(
      'No puede restarla antes del mes de la factura (noviembre de 2026).',
    );
    expect(() =>
      destinosDeIva([una], { fecha: '2026-12-01', escogido: { periodo: '2026-10-05' } }, CON_FACTURA),
    ).toThrow(PeriodoDeAplicacionInvalido);
    expect(() => exigirNoAntesDeLaFactura(una, '2026-11-01')).not.toThrow();
  });
});

describe('el mes que bloquea un cambio', () => {
  const amparada = (regla: ReglaDeRetencion, documentoId: string | null = 'd') => ({
    ...retencion(regla, '2026-12-15', documentoId),
    constanciaId: 'k',
  });

  it('no lo hay sin constancia (IVA), en el ISR de un saldo inicial ni antes del mes de la fecha de inicio', () => {
    expect(periodoQueBloquea(retencion('iva_otro_agente', '2026-12-15'), null)).toBeNull();
    expect(periodoQueBloquea(amparada('isr_opcional_simplificado', null), null)).toBeNull();
    expect(periodoQueBloquea(amparada('iva_otro_agente'), '2027-01-01')).toBeNull();
  });

  it('el mes de la fecha de inicio sí cuenta, aunque empezara a mediados, y el ISR del libro también', () => {
    expect(periodoQueBloquea(amparada('iva_otro_agente'), '2026-12-20')).toBe('2026-12-01');
    expect(periodoQueBloquea(retencion('isr_opcional_simplificado', '2026-12-15'), null)).toBe('2026-12-01');
  });
});
