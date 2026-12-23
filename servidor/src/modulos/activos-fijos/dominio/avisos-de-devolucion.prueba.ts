import { describe, expect, it } from 'vitest';
import { lineaDePrueba } from '../pruebas/escenario-de-costos.soporte.js';
import { avisosDeDevolucion } from './avisos-de-devolucion.js';

const nota = (cambios: Parameters<typeof lineaDePrueba>[0] = {}) => ({
  ...lineaDePrueba({ tipoDeDocumento: 'nota_de_credito', esActivoFijo: false, facturaCapitalizada: true, ...cambios }),
  capitalizadoCentavos: 0,
  descartada: true,
  conceptoId: 'concepto-1',
  ivaNoAcreditableCentavos: 0,
  emisionDeLaFacturaAfectada: null,
});

const momento = (fechaDeInicio: string | null, hoy = '2026-12-01') => ({ fechaDeInicio, hoy });

describe('los avisos al devolver una línea (AF-3d)', () => {
  it('una línea con marca no avisa nada', () => {
    expect(avisosDeDevolucion(nota({ esActivoFijo: true }), momento('2027-01-01'))).toEqual([]);
    expect(avisosDeDevolucion(nota({ tipoDeDocumento: 'factura' }), momento('2027-01-01'))).toEqual([]);
  });

  it('una nota sin marca cuya factura ya no tiene costos no vuelve a verse en la bandeja', () => {
    const [aviso] = avisosDeDevolucion(nota({ facturaCapitalizada: false }), momento(null));

    expect(aviso).toContain('no aparece en «Por capitalizar»');
  });

  it('una nota sin marca dice desde cuándo se aplica, si todavía no llega ese día', () => {
    expect(avisosDeDevolucion(nota({ documento: 'N-4' }), momento('2027-01-01'))).toEqual([
      'La nota de crédito N-4 se puede aplicar a un activo desde el 01/01/2027.',
    ]);
    expect(avisosDeDevolucion(nota(), momento('2027-01-01', '2027-01-01'))).toEqual([]);
  });
});
