import { describe, expect, it } from 'vitest';
import { exigirTipoDelRegimen, tiposParaLaFecha } from './tipos-de-factura-del-regimen.js';

const DEROGACION = '2025-07-09';
const de = (regimen: Parameters<typeof tiposParaLaFecha>[0]['regimen'], fecha = '2027-01-15') =>
  tiposParaLaFecha({ regimen, fecha, fechaDeDerogacion: DEROGACION });

const revisar = (
  regimen: Parameters<typeof exigirTipoDelRegimen>[1]['regimen'],
  tipo: Parameters<typeof exigirTipoDelRegimen>[0]['tipo'],
  cambio: { confirmado?: boolean; deLaSat?: boolean } = {},
) =>
  exigirTipoDelRegimen(
    { tipo, tipoDte: null, fechaEmision: '2026-12-31' },
    { regimen, confirmado: false, deLaSat: false, ...cambio },
  );

describe('qué facturas caben en cada régimen', () => {
  it('general propone FACT y ofrece las dos', () => {
    expect(de('general')).toMatchObject({ propuesto: 'FACT', ofrecidos: ['FACT', 'FCAM'], motivoSinTipos: null });
  });

  it('pequeño contribuyente propone FPEQ, nunca FPEC', () => {
    const tipos = de('pequeno_contribuyente');

    expect(tipos).toMatchObject({ propuesto: 'FPEQ', ofrecidos: ['FPEQ', 'FCAP'] });
    expect(tipos.avisos.FACT).toContain('emitir la FPEQ');
    expect(tipos.avisos.FPEQ).toBeUndefined();
  });

  it('primario y pecuario no propone ninguno', () => {
    const tipos = de('primario_pecuario');

    expect(tipos).toMatchObject({ propuesto: null, ofrecidos: ['FARP', 'FCRP', 'FPEC', 'FCPC'] });
    expect(tipos.avisos.FACT).toContain('también está inscrita en el régimen general');
  });

  it('no afiliado y sin régimen: ninguno, con el motivo', () => {
    expect(de('no_afiliado').motivoSinTipos).toContain('no afiliada al IVA');
    expect(de(null)).toMatchObject({ ofrecidos: [], propuesto: null });
    expect(de(null).motivoSinTipos).toContain('datos fiscales');
  });

  it('un régimen derogado no ofrece nada desde la derogación y antes solo desde el libro', () => {
    expect(de('pequeno_contribuyente_electronico').motivoSinTipos).toContain('31-2024');
    expect(de('pequeno_contribuyente_electronico', '2025-06-30').ofrecidos).toEqual(['FAPE', 'FCPE']);
    expect(de('contribuyente_agropecuario').ofrecidos).toEqual([]);
  });

  it('nombra el mes de la fecha de emisión', () => {
    expect(de('pequeno_contribuyente', '2026-12-31').avisos.FACT).toContain('En diciembre de 2026');
    expect(de('general', '2027-01-01').avisos.FPEQ).toContain('En enero de 2027');
  });
});

describe('registrar un tipo que no es del régimen', () => {
  it('sin confirmación se rechaza en el campo del tipo', () => {
    expect(() => revisar('pequeno_contribuyente', 'factura')).toThrowError(
      expect.objectContaining({
        codigo: 'tipo_de_factura_fuera_del_regimen',
        detalles: [expect.objectContaining({ campo: 'tipoDte' })],
      }),
    );
  });

  it('confirmado pasa y deja el motivo del rastro', () => {
    expect(revisar('pequeno_contribuyente', 'factura', { confirmado: true })).toContain('(2026-12)');
    expect(revisar('general', 'factura_pequeno_contribuyente', { confirmado: true })).not.toBeNull();
  });

  it('lo que cabe, lo de la SAT y lo que no es factura no piden nada', () => {
    expect(revisar('general', 'factura_cambiaria')).toBeNull();
    expect(revisar('pequeno_contribuyente', 'factura', { deLaSat: true })).toBeNull();
    expect(revisar('pequeno_contribuyente', 'recibo')).toBeNull();
    expect(revisar('no_afiliado', 'factura_especial_recibida')).toBeNull();
  });

  it('no afiliado no registra facturas ni confirmando', () => {
    expect(() => revisar('no_afiliado', 'factura', { confirmado: true })).toThrowError(
      expect.objectContaining({ codigo: 'no_afiliado_no_emite_facturas' }),
    );
  });
});
