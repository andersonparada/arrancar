import { describe, expect, it } from 'vitest';
import { decidirAprobacion, type PoliticaDeAprobacion, type SolicitudDeAprobacion } from './aprobacion-de-planilla.js';
import {
  EmbargoFijadoSobreElTope,
  IntervinienteNoPuedeAprobar,
  MotivoBajoMinimoRequerido,
  MotivoSinDocumentoRequerido,
} from './errores-de-planilla.js';

const POLITICA: PoliticaDeAprobacion = {
  mismaPersona: false,
  exigirMotivoBajoMinimo: true,
  exigirMotivoSinDocumento: true,
};
const LIMPIOS = { hayRecibosBajoElMinimo: false, haySinDocumentoExcedido: false, hayEmbargosFijadosSobreElTope: false };
const MOTIVO = 'Acuerdo de la finca por la temporada';

const solicitud = (cambios: Partial<SolicitudDeAprobacion> = {}): SolicitudDeAprobacion => ({
  aprobadorId: 'aprobador',
  calculadaPor: 'calculista',
  intervinientes: new Set(['calculista', 'capturista']),
  motivoBajoMinimo: null,
  motivoSinDocumento: null,
  ...cambios,
});

describe('decidirAprobacion', () => {
  it('aprueba a quien no calculó ni intervino, sin marcarla', () => {
    expect(decidirAprobacion(solicitud(), LIMPIOS, POLITICA)).toEqual({
      aprobadaPorLaMismaPersona: false,
      motivoBajoMinimo: null,
      motivoSinDocumento: null,
    });
  });

  it.each([
    ['quien calculó', 'calculista'],
    ['quien capturó novedades', 'capturista'],
  ])('rechaza a %s', (_nombre, aprobadorId) => {
    expect(() => decidirAprobacion(solicitud({ aprobadorId }), LIMPIOS, POLITICA)).toThrow(IntervinienteNoPuedeAprobar);
  });

  it('con la configuración de la misma persona la deja pasar y la marca', () => {
    const decision = decidirAprobacion(solicitud({ aprobadorId: 'calculista' }), LIMPIOS, {
      ...POLITICA,
      mismaPersona: true,
    });

    expect(decision.aprobadaPorLaMismaPersona).toBe(true);
  });

  it('pide el motivo si hay recibos bajo el mínimo y la empresa lo exige', () => {
    const hallazgos = { ...LIMPIOS, hayRecibosBajoElMinimo: true };

    expect(() => decidirAprobacion(solicitud(), hallazgos, POLITICA)).toThrow(MotivoBajoMinimoRequerido);
    expect(() => decidirAprobacion(solicitud({ motivoBajoMinimo: 'corto' }), hallazgos, POLITICA)).toThrow(
      MotivoBajoMinimoRequerido,
    );
    expect(decidirAprobacion(solicitud({ motivoBajoMinimo: MOTIVO }), hallazgos, POLITICA).motivoBajoMinimo).toBe(
      MOTIVO,
    );
  });

  it('si la empresa no exige el motivo, aprueba sin él', () => {
    const hallazgos = { ...LIMPIOS, hayRecibosBajoElMinimo: true };

    const decision = decidirAprobacion(solicitud(), hallazgos, { ...POLITICA, exigirMotivoBajoMinimo: false });

    expect(decision.motivoBajoMinimo).toBeNull();
  });

  it('pide el motivo de los días sin documento pasados del plazo', () => {
    const hallazgos = { ...LIMPIOS, haySinDocumentoExcedido: true };

    expect(() => decidirAprobacion(solicitud(), hallazgos, POLITICA)).toThrow(MotivoSinDocumentoRequerido);
    expect(decidirAprobacion(solicitud({ motivoSinDocumento: MOTIVO }), hallazgos, POLITICA).motivoSinDocumento).toBe(
      MOTIVO,
    );
  });

  it('no guarda un motivo que no hacía falta', () => {
    const decision = decidirAprobacion(solicitud({ motivoBajoMinimo: MOTIVO }), LIMPIOS, POLITICA);

    expect(decision.motivoBajoMinimo).toBeNull();
  });

  it('no aprueba con un embargo fijado a mano por encima del tope, aunque la empresa no pida motivos', () => {
    const hallazgos = { ...LIMPIOS, hayEmbargosFijadosSobreElTope: true };
    const permisiva = { ...POLITICA, mismaPersona: true, exigirMotivoBajoMinimo: false };

    expect(() => decidirAprobacion(solicitud(), hallazgos, POLITICA)).toThrow(EmbargoFijadoSobreElTope);
    expect(() => decidirAprobacion(solicitud(), hallazgos, permisiva)).toThrow(EmbargoFijadoSobreElTope);
  });
});
