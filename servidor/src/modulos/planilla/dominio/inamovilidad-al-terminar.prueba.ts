import { describe, expect, it } from 'vitest';
import {
  pideConstanciaDeRenuncia,
  pideRatificacionDeRenuncia,
  veredictoDeInamovilidad,
  veredictoDeLaPersona,
  type ReglasDeTerminacion,
} from './inamovilidad-al-terminar.js';

const reglas: ReglasDeTerminacion = {
  inamovilidadSinAutorizacion: 'rechazar',
  inamovilidadFinDePlazo: 'avisar',
  exigirConstanciaDeRenuncia: true,
  exigirRatificacionDeRenuncia: false,
};
const protegida = { protegida: true, autorizada: false };

describe('inamovilidad al terminar la relación', () => {
  it('quien no tiene protección registrada pasa siempre', () => {
    expect(
      veredictoDeInamovilidad({ causa: 'despido_injustificado', protegida: false, autorizada: false }, reglas),
    ).toBe('libre');
  });

  it.each(['despido_justificado', 'despido_injustificado', 'otra'] as const)(
    'el despido %s sin autorización se rechaza con la configuración predeterminada',
    (causa) => {
      expect(veredictoDeInamovilidad({ causa, ...protegida }, reglas)).toBe('rechazar');
    },
  );

  it('con «avisar» el despido sin autorización pasa con un aviso', () => {
    const avisar = { ...reglas, inamovilidadSinAutorizacion: 'avisar' } as const;

    expect(veredictoDeInamovilidad({ causa: 'otra', ...protegida }, avisar)).toBe('avisar');
  });

  it('el fin de plazo sigue su propia configuración', () => {
    expect(veredictoDeInamovilidad({ causa: 'fin_de_plazo_u_obra', ...protegida }, reglas)).toBe('avisar');
    expect(
      veredictoDeInamovilidad(
        { causa: 'fin_de_plazo_u_obra', ...protegida },
        { ...reglas, inamovilidadFinDePlazo: 'rechazar' },
      ),
    ).toBe('rechazar');
  });

  it('con autorización judicial pasa solo el despido justificado; los demás siguen la regla', () => {
    const autorizada = { protegida: true, autorizada: true };

    expect(veredictoDeInamovilidad({ causa: 'despido_justificado', ...autorizada }, reglas)).toBe('libre');
    expect(veredictoDeInamovilidad({ causa: 'despido_injustificado', ...autorizada }, reglas)).toBe('rechazar');
    expect(veredictoDeInamovilidad({ causa: 'otra', ...autorizada }, reglas)).toBe('rechazar');
    expect(veredictoDeInamovilidad({ causa: 'fin_de_plazo_u_obra', ...autorizada }, reglas)).toBe('avisar');
  });

  it('la fecha de fin no puede ser anterior a la autorización firme', () => {
    const datos = {
      causa: 'despido_justificado' as const,
      protegida: true,
      autorizada: true,
      autorizacionPosterior: true,
    };

    expect(veredictoDeInamovilidad(datos, reglas)).toBe('anterior_a_la_autorizacion');
  });

  it('por fallecimiento, renuncia o mutuo acuerdo pasa', () => {
    for (const causa of ['fallecimiento', 'renuncia', 'mutuo_acuerdo'] as const) {
      expect(veredictoDeInamovilidad({ causa, ...protegida }, reglas)).toBe('libre');
    }
  });

  it('la constancia de renuncia se pide en toda renuncia y todo mutuo acuerdo, no en otras causas', () => {
    expect(pideConstanciaDeRenuncia('renuncia', reglas)).toBe(true);
    expect(pideConstanciaDeRenuncia('mutuo_acuerdo', reglas)).toBe(true);
    expect(pideConstanciaDeRenuncia('despido_justificado', reglas)).toBe(false);
    expect(pideConstanciaDeRenuncia('renuncia', { ...reglas, exigirConstanciaDeRenuncia: false })).toBe(false);
  });

  it('la ratificación solo se pide en renuncias y acuerdos si la empresa la exige', () => {
    const exige = { ...reglas, exigirRatificacionDeRenuncia: true };

    expect(pideRatificacionDeRenuncia('renuncia', reglas)).toBe(false);
    expect(pideRatificacionDeRenuncia('mutuo_acuerdo', exige)).toBe(true);
    expect(pideRatificacionDeRenuncia('despido_justificado', exige)).toBe(false);
  });

  describe('la autorización se evalúa registro por registro de la misma relación', () => {
    const vale = { autorizada: true, autorizacionPosterior: false };
    const posterior = { autorizada: true, autorizacionPosterior: true };
    const sinAutorizacion = { autorizada: false, autorizacionPosterior: false };

    it('basta con que un registro tenga la autorización firme y no posterior a la fecha de fin', () => {
      const veredicto = veredictoDeLaPersona({ causa: 'despido_justificado', registros: [posterior, vale] }, reglas);

      expect(veredicto).toBe('libre');
    });

    it('no mezcla la autorización de un registro con la fecha de otro', () => {
      const soloPosterior = veredictoDeLaPersona({ causa: 'despido_justificado', registros: [posterior] }, reglas);
      const unoSinAutorizacion = veredictoDeLaPersona(
        { causa: 'despido_justificado', registros: [posterior, sinAutorizacion] },
        reglas,
      );

      expect(soloPosterior).toBe('anterior_a_la_autorizacion');
      expect(unoSinAutorizacion).toBe('anterior_a_la_autorizacion');
    });

    it('sin autorización vale la regla de la empresa y, de varias, la más severa', () => {
      const avisar = { ...reglas, inamovilidadSinAutorizacion: 'avisar' as const };

      expect(veredictoDeLaPersona({ causa: 'despido_injustificado', registros: [sinAutorizacion] }, avisar)).toBe(
        'avisar',
      );
      expect(veredictoDeLaPersona({ causa: 'despido_injustificado', registros: [vale, sinAutorizacion] }, avisar)).toBe(
        'avisar',
      );
      expect(veredictoDeLaPersona({ causa: 'despido_justificado', registros: [] }, avisar)).toBe('libre');
    });
  });
});
