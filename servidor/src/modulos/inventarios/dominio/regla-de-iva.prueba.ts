import { describe, expect, it } from 'vitest';
import {
  AVISO_APROBADO_CON_IVA_POR_SU_CAUSA,
  AVISO_APROBADO_SIN_SOPORTE,
  AVISO_DE_SOPORTE_ANTES_DE_APROBAR,
  AVISO_DE_SOPORTE_SIN_DEBITO,
  AVISO_SIN_DATOS_FISCALES,
  REGIMENES_DE_IVA_CON_DEBITO,
  avisosAlAprobar,
  avisosAlRegistrar,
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
      expect(reglaDeIva('general', faltante(causa, false))).toEqual({ requiereFactura: true, avisos: [] });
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
    expect(avisosAlRegistrar(regimen, ['robo_o_hurto'])).toEqual([AVISO_DE_SOPORTE_SIN_DEBITO]);
    expect(avisosAlAprobar(regimen, [{ causa: 'sin_causa_exceptuada', conSoporte: false }])).toEqual([]);
  });

  it('sin débito el aviso del soporte es corto: no pide actas de auditor ni aseguradora', () => {
    const [corto] = avisosAlRegistrar('pequeno_contribuyente', ['robo_o_hurto']);
    const [largo] = avisosAlRegistrar('general', ['robo_o_hurto']);

    expect(corto!.length).toBeLessThan(200);
    expect(corto).not.toMatch(/auditor|aseguradora|Requiere factura/);
    expect(largo).toMatch(/auditor de la SAT.*aseguradora.*Requiere factura/);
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

describe('avisos del IVA de un ajuste', () => {
  const EXCEPTUADAS = ['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto'];

  it.each(EXCEPTUADAS)('al aprobar %s sin soporte manda a facturar y no ofrece completar en su lugar', (causa) => {
    const avisos = avisosAlAprobar('general', [{ causa, conSoporte: false }]);

    expect(avisos).toEqual([AVISO_APROBADO_SIN_SOPORTE]);
    expect(avisos[0]).toContain('completar el soporte después no quita la marca');
    expect(avisos[0]).not.toContain('o complete el soporte');
  });

  it('al aprobar sin causa que lo exceptúe lo dice, tenga o no soporte', () => {
    for (const conSoporte of [true, false]) {
      expect(avisosAlAprobar('general', [{ causa: 'sin_causa_exceptuada', conSoporte }])).toEqual([
        AVISO_APROBADO_CON_IVA_POR_SU_CAUSA,
      ]);
    }
  });

  it('al aprobar un faltante exceptuado con soporte no avisa nada', () => {
    expect(avisosAlAprobar('general', [{ causa: 'caso_fortuito', conSoporte: true }])).toEqual([]);
  });

  it('cada texto sale una sola vez aunque haya varias líneas, también sin datos fiscales', () => {
    const faltantes = ['robo_o_hurto', 'caso_fortuito', 'sin_causa_exceptuada', 'sin_causa_exceptuada'].map(
      (causa) => ({ causa, conSoporte: false }),
    );

    expect(avisosAlAprobar(null, faltantes)).toEqual([
      AVISO_SIN_DATOS_FISCALES,
      AVISO_APROBADO_SIN_SOPORTE,
      AVISO_APROBADO_CON_IVA_POR_SU_CAUSA,
    ]);
    expect(avisosAlRegistrar(null, ['robo_o_hurto', 'caso_fortuito'])).toEqual([
      AVISO_SIN_DATOS_FISCALES,
      AVISO_DE_SOPORTE_ANTES_DE_APROBAR,
    ]);
  });

  it('al registrar no avisa de lo que no puede completarse con un soporte', () => {
    expect(avisosAlRegistrar('general', ['sin_causa_exceptuada'])).toEqual([]);
  });
});
