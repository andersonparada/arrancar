import { describe, expect, it } from 'vitest';
import {
  AVISO_FALTANTE_SIN_SOPORTE,
  AVISO_SIN_DATOS_FISCALES,
  REGIMENES_DE_IVA_CON_DEBITO,
  reglaDeIva,
  type HechoDeIva,
} from './regla-de-iva.js';

const SIN_DEBITO = [
  'pequeno_contribuyente',
  'pequeno_contribuyente_electronico',
  'contribuyente_agropecuario',
  'primario_pecuario',
  'no_afiliado',
];

const faltante = (causa: string, conSoporte: boolean): HechoDeIva => ({ tipo: 'faltante', causa, conSoporte });

describe('reglaDeIva', () => {
  it('solo el régimen general tiene débito fiscal (V-3)', () => {
    expect(REGIMENES_DE_IVA_CON_DEBITO).toEqual(['general']);
  });

  it('exige factura por un faltante sin causa exceptuada, con o sin soporte', () => {
    expect(reglaDeIva('general', faltante('sin_causa_exceptuada', false)).requiereFactura).toBe(true);
    expect(reglaDeIva('general', faltante('sin_causa_exceptuada', true)).requiereFactura).toBe(true);
  });

  it('exceptúa los faltantes de perecederos, caso fortuito y robo solo con su soporte completo', () => {
    for (const causa of ['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto']) {
      expect(reglaDeIva('general', faltante(causa, true))).toEqual({ requiereFactura: false, avisos: [] });
      expect(reglaDeIva('general', faltante(causa, false))).toEqual({
        requiereFactura: true,
        avisos: [AVISO_FALTANTE_SIN_SOPORTE],
      });
    }
  });

  it('exige factura por el retiro, la donación y la muestra', () => {
    for (const causa of ['retiro_del_dueno', 'donacion', 'muestra'] as const) {
      expect(reglaDeIva('general', { tipo: 'salida_especial', causa }).requiereFactura).toBe(true);
    }
  });

  it('no exige factura donde no hubo pérdida ni salida: sobrantes y errores de registro', () => {
    expect(reglaDeIva('general', { tipo: 'sin_iva' })).toEqual({ requiereFactura: false, avisos: [] });
  });

  it.each(SIN_DEBITO)('con %s no exige factura en ningún caso', (regimen) => {
    expect(reglaDeIva(regimen, faltante('sin_causa_exceptuada', false)).requiereFactura).toBe(false);
    expect(reglaDeIva(regimen, { tipo: 'salida_especial', causa: 'donacion' }).requiereFactura).toBe(false);
    expect(reglaDeIva(regimen, faltante('robo_o_hurto', false)).avisos).toEqual([]);
  });

  it('un régimen que nadie conoce nace sin débito', () => {
    expect(reglaDeIva('regimen_nuevo', { tipo: 'salida_especial', causa: 'retiro_del_dueno' }).requiereFactura).toBe(
      false,
    );
  });

  it('sin datos fiscales asume el régimen general y lo avisa', () => {
    const resultado = reglaDeIva(null, { tipo: 'salida_especial', causa: 'muestra' });

    expect(resultado).toEqual({ requiereFactura: true, avisos: [AVISO_SIN_DATOS_FISCALES] });
  });
});
