import { describe, expect, it } from 'vitest';
import { GLOSARIO } from '@/modulos/core/ayuda/glosario';
import { AYUDA_EMPRESAS, CAMPOS_EMPRESAS, PASO_SIN_REGIMEN_FISCAL } from '@/modulos/empresas/ayuda';
import { CAMPOS_FISCALES } from './ayuda';
import {
  AGENTES_DE_RETENCION_DE_IVA,
  AYUDA_DE_REGIMEN_DE_ISR_DE_EMPRESA,
  AYUDA_DE_REGIMEN_DE_IVA,
  AYUDA_DE_REGIMEN_DE_IVA_DE_PROVEEDOR,
  REGIMENES_DE_IVA,
  TEXTOS_DE_REGIMEN_DEROGADO,
  TEXTOS_FISCALES,
} from './textos';

const textosDeAyuda = (): string[] => [
  ...Object.values(AYUDA_DE_REGIMEN_DE_IVA),
  ...Object.values(AYUDA_DE_REGIMEN_DE_ISR_DE_EMPRESA),
  ...Object.values(AYUDA_DE_REGIMEN_DE_IVA_DE_PROVEEDOR),
  ...Object.values(TEXTOS_FISCALES),
  ...Object.values(TEXTOS_DE_REGIMEN_DEROGADO),
  ...Object.values(CAMPOS_FISCALES).flatMap((campo) => [campo.texto, campo.donde]),
];

describe('textos fiscales de ayuda', () => {
  it('ninguno lleva cifras de ley ni el mes de la derogación', () => {
    for (const texto of textosDeAyuda()) {
      expect(texto).not.toMatch(/\d+\s?%/);
      expect(texto).not.toMatch(/julio de 2025/);
    }
    expect(Object.values(REGIMENES_DE_IVA).join(' ')).not.toMatch(/2025/);
  });

  it('ser agente de retención del IVA exige un acto de la SAT o de la ley: exportar o la contabilidad no bastan', () => {
    expect(AGENTES_DE_RETENCION_DE_IVA.otro).toBe('Otro (designado por la SAT o por la ley)');
    expect(AGENTES_DE_RETENCION_DE_IVA.exportador).toContain('habitual inscrito');
    expect(AGENTES_DE_RETENCION_DE_IVA.otro).not.toMatch(/contabilidad/);
    expect(CAMPOS_FISCALES.agenteDeRetencionIva.texto).toContain('No se es por exportar');
    expect(TEXTOS_FISCALES.agenteIvaAyuda).toContain('Exportar no basta');
  });

  it('la casilla del ISR habla solo de los proveedores del régimen opcional simplificado', () => {
    expect(TEXTOS_FISCALES.agenteIsrEtiqueta).not.toBe('Lleva contabilidad completa (agente de retención del ISR)');
    expect(TEXTOS_FISCALES.agenteIsrAyuda).toContain('trabajadores y a no residentes');
  });

  it('el aviso de un régimen derogado cita el decreto y no bloquea', () => {
    expect(AYUDA_DE_REGIMEN_DE_IVA.contribuyente_agropecuario).toContain('Decreto 31-2024');
    expect(TEXTOS_DE_REGIMEN_DEROGADO.ficha).toContain('Decreto 31-2024');
  });

  it('el NIT de la empresa y sus términos no hablan de «CF» y la fecha de inicio ya no dice «libremente»', () => {
    expect(CAMPOS_EMPRESAS.nit).not.toMatch(/\bCF\b/);
    expect(GLOSARIO.nit.definicion).not.toMatch(/\bCF\b/);
    expect(CAMPOS_EMPRESAS.fechaDeInicio.texto).not.toContain('libremente');
    expect(CAMPOS_EMPRESAS.fechaDeInicio.texto).toContain('reabrir la carga');
    expect(GLOSARIO['fecha-de-inicio'].definicion).not.toContain('libremente');
  });

  it('la ficha de la empresa explica los términos fiscales del glosario', () => {
    const claves = AYUDA_EMPRESAS.ficha.terminos;
    for (const clave of ['nit', 'regimen-de-iva', 'regimen-de-isr', 'agente-de-retencion']) {
      expect(claves).toContain(clave);
    }
  });

  it('el paso sin Libro de compras avisa y manda a soporte, sin decir que se calcula como régimen general', () => {
    expect(PASO_SIN_REGIMEN_FISCAL.texto).toContain('Pida a soporte que active Libro de compras');
    expect(PASO_SIN_REGIMEN_FISCAL.texto).toContain('también si es del régimen general');
    expect(PASO_SIN_REGIMEN_FISCAL.texto).not.toContain('Si su empresa no es del régimen general');
    expect(PASO_SIN_REGIMEN_FISCAL.texto).not.toMatch(/calcula como régimen general/);
  });
});
