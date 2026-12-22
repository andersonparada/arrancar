import { describe, expect, it } from 'vitest';
import type { LineaDeEventoDePlanilla } from '../../core/contratos/planilla.contratos.js';
import { avisosDeRetencionesSinBeneficiario } from './retenciones-sin-beneficiario.js';

const linea = (cambios: Partial<LineaDeEventoDePlanilla>): LineaDeEventoDePlanilla => ({
  conceptoId: 'c',
  tipo: 'descuento',
  naturaleza: 'cuota_sindical',
  destino: 'administracion',
  localidadId: 'l',
  moduloDeRubro: null,
  montoCentavos: 1_000,
  trabajadorId: null,
  relacionId: null,
  terceroId: null,
  cotizaIgss: true,
  contraProvisionCentavos: 0,
  excesoCentavos: 0,
  claseDeDescuento: null,
  beneficiarioTerceroId: null,
  descripcion: null,
  reserva: null,
  ...cambios,
});

describe('retenciones sin beneficiario', () => {
  it('avisa una vez, sin cifras, cuando una retención no dice a quién se entrega', () => {
    const avisos = avisosDeRetencionesSinBeneficiario([linea({}), linea({ naturaleza: 'embargo_judicial' })]);

    expect(avisos).toEqual([{ codigo: 'retencion_sin_beneficiario', detalle: expect.stringContaining('2 retención') }]);
    expect(avisos[0]?.detalle).not.toMatch(/\d{2,}\.\d{2}/);
  });

  it('no avisa si todas tienen beneficiario ni por el IGSS, el ISR o el anticipo', () => {
    expect(
      avisosDeRetencionesSinBeneficiario([
        linea({ beneficiarioTerceroId: 'ter' }),
        linea({ naturaleza: 'igss_laboral' }),
        linea({ naturaleza: 'isr' }),
        linea({ naturaleza: 'anticipo' }),
      ]),
    ).toEqual([]);
  });
});
