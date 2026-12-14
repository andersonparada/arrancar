import { describe, expect, it } from 'vitest';
import { advertenciasDeConcepto } from './advertencias-de-concepto.js';
import { Concepto } from './concepto.js';
import { CONCEPTOS_DE_LEY } from './conceptos-de-ley.js';
import { EMPRESA, datosDeEjemplo } from './conceptos-de-ejemplo.soporte.js';
import { AfectacionDeSistema, ConceptoDeSistema, ConceptoInvalido } from './errores-de-concepto.js';
import { NATURALEZAS } from './naturalezas.js';

const propio = (cambios: Parameters<typeof datosDeEjemplo>[0] = {}) => Concepto.crear(EMPRESA, datosDeEjemplo(cambios));
const deSistema = (clave: string) => {
  const { datos } = CONCEPTOS_DE_LEY.find((concepto) => concepto.claveDeSistema === clave)!;
  return Concepto.crearDeSistema(EMPRESA, clave, datos);
};

const SIN_IGSS = { ...NATURALEZAS.bonificacion_voluntaria.afectaciones, afectaSeguridadSocial: false };

describe('Concepto', () => {
  it('copia las afectaciones de su naturaleza', () => {
    expect(propio().instantanea()).toMatchObject({
      afectaciones: NATURALEZAS.bonificacion_voluntaria.afectaciones,
      afectacionesAjustadas: false,
      motivoDeAjuste: null,
      claveDeSistema: null,
    });
  });

  it('un bono propio cotiza al IGSS aunque se llame bono (Acuerdo 1421 art. 4)', () => {
    expect(propio().instantanea().afectaciones.afectaSeguridadSocial).toBe(true);
  });

  it('al cambiar su naturaleza vuelve a copiar las afectaciones y borra el ajuste', () => {
    const concepto = propio();
    concepto.ajustarAfectaciones(SIN_IGSS, 'Pago por un acuerdo especial con el sindicato');

    concepto.cambiarDatos(datosDeEjemplo({ naturaleza: 'reembolso' }));

    expect(concepto.instantanea()).toMatchObject({
      afectaciones: NATURALEZAS.reembolso.afectaciones,
      afectacionesAjustadas: false,
      motivoDeAjuste: null,
    });
  });

  describe('ajustar afectaciones', () => {
    it('queda marcado como ajustado, con su motivo', () => {
      const concepto = propio();

      concepto.ajustarAfectaciones(SIN_IGSS, '  Pago por un acuerdo especial con el sindicato ');

      expect(concepto.instantanea()).toMatchObject({
        afectaciones: SIN_IGSS,
        afectacionesAjustadas: true,
        motivoDeAjuste: 'Pago por un acuerdo especial con el sindicato',
      });
    });

    it('exige un motivo de 10 a 300 caracteres', () => {
      expect(() => propio().ajustarAfectaciones(SIN_IGSS, 'corto')).toThrow(ConceptoInvalido);
      expect(() => propio().ajustarAfectaciones(SIN_IGSS, 'x'.repeat(301))).toThrow(ConceptoInvalido);
    });

    it('al volver a lo que dice la ley, el ajuste se borra', () => {
      const concepto = propio();
      concepto.ajustarAfectaciones(SIN_IGSS, 'Pago por un acuerdo especial con el sindicato');

      concepto.ajustarAfectaciones(NATURALEZAS.bonificacion_voluntaria.afectaciones, 'Se restablece según la ley');

      expect(concepto.instantanea()).toMatchObject({ afectacionesAjustadas: false, motivoDeAjuste: null });
    });

    it('un concepto de sistema no se ajusta', () => {
      expect(() => deSistema('jornal').ajustarAfectaciones(SIN_IGSS, 'Intento de ajustar la ley')).toThrow(
        AfectacionDeSistema,
      );
    });

    it('quitar la cuota del IGSS a lo que la ley afecta deja la advertencia fija', () => {
      expect(advertenciasDeConcepto('bonificacion_voluntaria', SIN_IGSS)[0]).toContain('Acuerdo 1421, art. 4');
      expect(
        advertenciasDeConcepto('bonificacion_voluntaria', NATURALEZAS.bonificacion_voluntaria.afectaciones),
      ).toEqual([]);
      expect(advertenciasDeConcepto('reembolso', NATURALEZAS.reembolso.afectaciones)).toEqual([]);
    });
  });

  describe('concepto de sistema', () => {
    it('cambia su nombre, código, orden, si se imprime y si está activo', () => {
      const concepto = deSistema('jornal');
      const datos = { ...CONCEPTOS_DE_LEY.find((c) => c.claveDeSistema === 'jornal')!.datos };

      concepto.cambiarDatos({
        ...datos,
        codigo: 'JORNAL_DIA',
        nombre: 'Jornal diario',
        nombreEnRecibo: 'Jornal',
        ordenEnRecibo: 5,
        imprimir: false,
        activo: false,
      });

      expect(concepto.instantanea()).toMatchObject({ codigo: 'JORNAL_DIA', nombre: 'Jornal diario', activo: false });
    });

    it.each([
      ['la naturaleza', { naturaleza: 'comision' as const }],
      ['la forma de cálculo', { formaDeCalculo: 'monto_fijo' as const }],
      ['el valor', { valor: '99' }],
    ])('no cambia %s', (_que, cambios) => {
      const concepto = deSistema('jornal');
      const datos = CONCEPTOS_DE_LEY.find((c) => c.claveDeSistema === 'jornal')!.datos;

      expect(() => concepto.cambiarDatos({ ...datos, ...cambios })).toThrow(ConceptoDeSistema);
    });

    it('no se elimina', () => {
      expect(() => deSistema('isr').exigirEliminable()).toThrow(ConceptoDeSistema);
      expect(() => propio().exigirEliminable()).not.toThrow();
    });
  });
});
