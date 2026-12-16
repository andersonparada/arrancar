import { describe, expect, it } from 'vitest';
import {
  pideConstanciaDeRenuncia,
  pideRatificacionDeRenuncia,
  veredictoDeInamovilidad,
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
});
