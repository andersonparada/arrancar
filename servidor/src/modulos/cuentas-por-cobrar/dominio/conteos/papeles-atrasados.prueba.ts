import { describe, expect, it } from 'vitest';
import {
  AVISO_DEL_SOBRANTE_DEL_DIA,
  avisoDeDineroYaContado,
  avisosDelDepositoCambiado,
  avisosDelDineroRecibido,
  exigirSinFaltantePosterior,
  type AjusteVigente,
} from './papeles-atrasados.js';
import type { TipoDeAjusteDeConteo } from './tipos-de-ajuste.js';

const ajuste = (tipo: TipoDeAjusteDeConteo, fecha = '2027-01-05'): AjusteVigente => ({ tipo, fecha });

describe('venta o cobro en efectivo frente a los ajustes', () => {
  it('anterior a un sobrante se rechaza, aunque haya otros ajustes', () => {
    const ajustes = [ajuste('saldo_inicial', '2027-01-10'), ajuste('sobrante')];
    expect(() => avisosDelDineroRecibido('2027-01-04', ajustes)).toThrow(
      'Ese dinero ya se anotó como sobrante. Anule antes ese ajuste, anote la venta o el cobro y cuente de nuevo.',
    );
  });

  it.each(['saldo_inicial', 'dinero_del_dueno', 'faltante'] as const)(
    'anterior a un %s avisa; del mismo día, no',
    (tipo) => {
      expect(avisosDelDineroRecibido('2027-01-03', [ajuste(tipo)])).toEqual([avisoDeDineroYaContado('2027-01-05')]);
      expect(avisosDelDineroRecibido('2027-01-05', [ajuste(tipo)])).toEqual([]);
      expect(avisosDelDineroRecibido('2027-01-06', [ajuste(tipo)])).toEqual([]);
    },
  );

  it('el mismo día de un sobrante avisa, y con otro ajuste posterior salen los dos avisos', () => {
    expect(avisosDelDineroRecibido('2027-01-05', [ajuste('sobrante')])).toEqual([AVISO_DEL_SOBRANTE_DEL_DIA]);
    const ajustes = [ajuste('sobrante'), ajuste('faltante', '2027-01-08'), ajuste('dinero_del_dueno', '2027-01-20')];
    expect(avisosDelDineroRecibido('2027-01-05', ajustes)).toEqual([
      avisoDeDineroYaContado('2027-01-20'),
      AVISO_DEL_SOBRANTE_DEL_DIA,
    ]);
    expect(avisoDeDineroYaContado('2027-01-20')).toMatch(/^El 20\/01\/2027 se contó/);
  });
});

describe('cambios a un depósito frente a los ajustes', () => {
  it('avisa con un ajuste de cualquier tipo ese día o después, una sola vez', () => {
    const ajustes = [ajuste('sobrante'), ajuste('faltante', '2027-01-15')];
    expect(avisosDelDepositoCambiado('2027-01-05', ajustes)).toEqual([avisoDeDineroYaContado('2027-01-15')]);
    expect(avisosDelDepositoCambiado('2027-01-16', ajustes)).toEqual([]);
  });

  it('solo un faltante posterior lo rechaza, con su fecha', () => {
    expect(() => exigirSinFaltantePosterior('2027-01-05', [ajuste('faltante', '2027-01-15')])).toThrow(
      'Hay un faltante ajustado el 15/01/2027, posterior a ese depósito. Anule antes ese ajuste, anote o corrija el depósito y cuente de nuevo.',
    );
    expect(() => exigirSinFaltantePosterior('2027-01-05', [ajuste('faltante'), ajuste('sobrante')])).not.toThrow();
  });
});
