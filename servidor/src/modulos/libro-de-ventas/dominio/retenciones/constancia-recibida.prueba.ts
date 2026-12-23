import { describe, expect, it } from 'vitest';
import { crearConstancia, constanciaDeLaFacturaEspecial, type DatosDeConstancia } from './constancia-recibida.js';
import {
  ConstanciaInvalida,
  ConstanciaNoCuadra,
  RetencionesDeLaConstanciaInvalidas,
} from './errores-de-retenciones.js';
import { nuevaRetencion, type RetencionRecibida } from './retencion-recibida.js';

const HOY = '2026-04-20';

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

const datos: DatosDeConstancia & { empresaId: string } = {
  empresaId: 'empresa',
  clienteId: 'cliente',
  impuesto: 'iva',
  numero: ' C-1 ',
  fecha: '2026-04-10',
  total: 36_000,
};
const crear = (retenciones: RetencionRecibida[], cambios: Partial<typeof datos> = {}) =>
  crearConstancia({ ...datos, ...cambios }, { retenciones, hoy: HOY });

describe('crearConstancia', () => {
  it('ampara retenciones del mismo cliente e impuesto cuya suma da el total, y recorta el número', () => {
    const constancia = crear([retencion(), retencion()]);

    expect(constancia).toMatchObject({
      numero: 'C-1',
      total: 36_000,
      archivoId: null,
      esElDocumento: false,
      estado: 'vigente',
    });
  });

  it('si la suma no da el total dice la diferencia', () => {
    expect(() => crear([retencion()])).toThrow(ConstanciaNoCuadra);
    try {
      crear([retencion()]);
    } catch (error) {
      expect((error as ConstanciaNoCuadra).detalles).toEqual({ diferencia: '180.00' });
    }
  });

  it('rechaza la retención anulada, la que ya tiene constancia, la de otro cliente o impuesto y la de factura especial', () => {
    const malas = [
      retencion({ estado: 'anulada' }),
      retencion({ constanciaId: 'otra' }),
      retencion({ clienteId: 'otro' }),
      retencion({ impuesto: 'isr', regla: 'isr_opcional_simplificado' }),
      retencion({ regla: 'iva_factura_especial' }),
    ];

    for (const mala of malas) {
      expect(() => crear([retencion(), mala], { total: 36_000 })).toThrow(RetencionesDeLaConstanciaInvalidas);
    }
  });

  it('sin retenciones no hay constancia', () => {
    expect(() => crear([])).toThrow(RetencionesDeLaConstanciaInvalidas);
  });

  it('valida el número, la fecha (no futura) y el total', () => {
    const una = [retencion()];

    expect(() => crear(una, { numero: '  ' })).toThrow(ConstanciaInvalida);
    expect(() => crear(una, { numero: 'x'.repeat(41) })).toThrow(ConstanciaInvalida);
    expect(() => crear(una, { fecha: '2026-13-40' })).toThrow(ConstanciaInvalida);
    expect(() => crear(una, { fecha: '2026-04-21' })).toThrow(ConstanciaInvalida);
    expect(() => crear(una, { total: 0 })).toThrow(ConstanciaInvalida);
  });
});

describe('constancia de la factura especial', () => {
  it('es el propio documento: sin archivo y marcada así', () => {
    const constancia = constanciaDeLaFacturaEspecial({
      empresaId: 'empresa',
      clienteId: 'cliente',
      impuesto: 'iva',
      numero: 'ESP-1',
      fecha: '2026-03-15',
      total: 120_000,
    });

    expect(constancia).toMatchObject({ esElDocumento: true, archivoId: null, estado: 'vigente' });
  });
});
