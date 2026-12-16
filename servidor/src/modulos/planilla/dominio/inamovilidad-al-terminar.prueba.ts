import { describe, expect, it } from 'vitest';
import {
  pideConstanciaDeRenuncia,
  veredictoDeInamovilidad,
  type ReglasDeTerminacion,
} from './inamovilidad-al-terminar.js';

const reglas: ReglasDeTerminacion = {
  inamovilidadSinAutorizacion: 'rechazar',
  inamovilidadFinDePlazo: 'avisar',
  exigirConstanciaDeRenuncia: true,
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

  it('con autorización judicial, o por fallecimiento, renuncia o mutuo acuerdo, pasa', () => {
    expect(veredictoDeInamovilidad({ causa: 'despido_justificado', protegida: true, autorizada: true }, reglas)).toBe(
      'libre',
    );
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
});
