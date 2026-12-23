import { describe, expect, it } from 'vitest';
import { configuracionDeAprobaciones } from './aprobaciones.modulo.js';
import { AYUDA_DE_LAS_FIRMAS, AYUDA_DE_LOS_TIPOS, AYUDA_DE_NIVELES } from './textos-de-aprobaciones.js';

const variable = (nombre: string) =>
  configuracionDeAprobaciones.find((v) => v.clave === `bancos.aprobaciones.${nombre}`)!;
const acepta = (nombre: string, valor: unknown) => variable(nombre).esquema.safeParse(valor).success;

describe('las variables de aprobación', () => {
  it('declara las seis', () => {
    expect(configuracionDeAprobaciones.map((v) => v.clave)).toEqual([
      'bancos.aprobaciones.cheques',
      'bancos.aprobaciones.notas_de_debito',
      'bancos.aprobaciones.transferencias',
      'bancos.aprobaciones.niveles',
      'bancos.aprobaciones.acumular_por',
      'bancos.aprobaciones.dias_sin_referencia',
    ]);
  });

  it('las cinco que controlan el pago son de la empresa y auditadas; el aviso de la referencia no cambia', () => {
    for (const nombre of ['cheques', 'notas_de_debito', 'transferencias', 'niveles', 'acumular_por']) {
      expect(variable(nombre)).toMatchObject({ niveles: ['empresa'], auditada: true });
    }
    expect(variable('dias_sin_referencia').niveles).toEqual(['instalacion', 'empresa']);
    expect(variable('dias_sin_referencia').auditada).toBeUndefined();
  });

  it('por omisión nada pide aprobación, se junta por día y todo pasa con una persona', () => {
    expect(variable('cheques').predeterminado).toBe(false);
    expect(variable('notas_de_debito').predeterminado).toBe(false);
    expect(variable('transferencias').predeterminado).toBe(false);
    expect(variable('acumular_por').predeterminado).toBe('dia');
    expect(variable('dias_sin_referencia').predeterminado).toBe(3);
    expect(variable('niveles').predeterminado).toEqual([{ desde: '0.00', aprobadores: 1 }]);
  });

  it('la ayuda lleva las frases fijas del contador', () => {
    expect(variable('niveles').descripcion).toContain(AYUDA_DE_NIVELES);
    for (const tipo of ['cheques', 'notas_de_debito', 'transferencias']) {
      expect(variable(tipo).descripcion).toContain(AYUDA_DE_LOS_TIPOS);
      expect(variable(tipo).descripcion).toContain(AYUDA_DE_LAS_FIRMAS);
    }
  });

  it('los niveles aceptan uno o dos, crecientes', () => {
    expect(acepta('niveles', [{ desde: '5000.00', aprobadores: 1 }])).toBe(true);
    expect(
      acepta('niveles', [
        { desde: '5000.00', aprobadores: 1 },
        { desde: '50000.00', aprobadores: 2 },
      ]),
    ).toBe(true);
  });

  it('los niveles rechazan lo vacío, tres niveles, montos que no crecen y aprobadores que bajan', () => {
    const nivel = (desde: string, aprobadores: number) => ({ desde, aprobadores });
    expect(acepta('niveles', [])).toBe(false);
    expect(acepta('niveles', [nivel('1.00', 1), nivel('2.00', 1), nivel('3.00', 2)])).toBe(false);
    expect(acepta('niveles', [nivel('50.00', 1), nivel('50.00', 2)])).toBe(false);
    expect(acepta('niveles', [nivel('50.00', 2), nivel('500.00', 1)])).toBe(false);
  });

  it('los montos de los niveles quedan sin ceros a la izquierda', () => {
    const niveles = [
      { desde: '000.50', aprobadores: 1 },
      { desde: '0500.00', aprobadores: 2 },
    ];
    expect(variable('niveles').esquema.parse(niveles)).toEqual([
      { desde: '0.50', aprobadores: 1 },
      { desde: '500.00', aprobadores: 2 },
    ]);
  });

  it('los niveles rechazan tres aprobadores y montos sin dos decimales', () => {
    expect(acepta('niveles', [{ desde: '0.00', aprobadores: 3 }])).toBe(false);
    expect(acepta('niveles', [{ desde: '5000', aprobadores: 1 }])).toBe(false);
  });

  it('acumular por acepta día, semana o no; los días sin referencia, de 1 a 30', () => {
    for (const valor of ['dia', 'semana', 'no']) expect(acepta('acumular_por', valor)).toBe(true);
    expect(acepta('acumular_por', 'mes')).toBe(false);
    expect(acepta('dias_sin_referencia', 0)).toBe(false);
    expect(acepta('dias_sin_referencia', 30)).toBe(true);
    expect(acepta('dias_sin_referencia', 31)).toBe(false);
  });
});
