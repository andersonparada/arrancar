import { describe, expect, it } from 'vitest';
import {
  AVISO_DEL_SOBRANTE_DEL_DIA,
  avisoDeDepositoYaSalido,
  avisoDeDineroYaContado,
  avisoDeFaltanteQueEraElPago,
  avisosDelPagoCorregido,
  avisosDelDepositoCambiado,
  avisosDelDepositoCorregido,
  avisosDelDepositoNuevo,
  avisosDelDineroRecibido,
  exigirSinFaltantePosterior,
  type AjusteVigente,
} from './papeles-atrasados.js';
import type { TipoDeAjusteDeConteo } from './tipos-de-ajuste.js';

const ANOTADO = new Date('2027-01-10T12:00:00Z');
const DESPUES_DE_ANOTARLO = new Date('2027-01-20T12:00:00Z');
const ANTES_DE_ANOTARLO = new Date('2027-01-06T12:00:00Z');

const ajuste = (tipo: TipoDeAjusteDeConteo, fecha = '2027-01-05', creadoEn = DESPUES_DE_ANOTARLO): AjusteVigente => ({
  tipo,
  fecha,
  creadoEn,
});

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
    expect(avisosDelDepositoCambiado({ fecha: '2027-01-05', anotadoEn: ANOTADO }, ajustes)).toEqual([
      avisoDeDineroYaContado('2027-01-15'),
    ]);
    expect(avisosDelDepositoCambiado({ fecha: '2027-01-16', anotadoEn: ANOTADO }, ajustes)).toEqual([]);
  });

  it('solo un faltante posterior lo rechaza, con su fecha', () => {
    expect(() => exigirSinFaltantePosterior('2027-01-05', [ajuste('faltante', '2027-01-15')])).toThrow(
      'Hay un faltante ajustado el 15/01/2027, posterior a ese depósito. Anule antes ese ajuste, anote o corrija el depósito y cuente de nuevo.',
    );
    expect(() => exigirSinFaltantePosterior('2027-01-05', [ajuste('faltante'), ajuste('sobrante')])).not.toThrow();
  });
});

describe('un depósito nuevo con fecha atrasada', () => {
  it.each(['saldo_inicial', 'dinero_del_dueno', 'sobrante'] as const)(
    'anterior a un %s avisa que no anote una salida; del mismo día o posterior, no',
    (tipo) => {
      expect(avisosDelDepositoNuevo('2027-01-03', [ajuste(tipo)])).toEqual([
        'El 05/01/2027 se contó el dinero y se anotó un ajuste. Si este depósito ya había salido antes de contar, ' +
          'pida que anulen ese ajuste y cuenten de nuevo.',
      ]);
      expect(avisosDelDepositoNuevo('2027-01-05', [ajuste(tipo)])).toEqual([]);
      expect(avisosDelDepositoNuevo('2027-01-06', [ajuste(tipo)])).toEqual([]);
    },
  );
});

describe('corregir la fecha o el total de un depósito', () => {
  const de = (fecha: string, totalCentavos: number) => ({ fecha, totalCentavos });
  const corregir = (despues: ReturnType<typeof de>) =>
    avisosDelDepositoCorregido({ antes: de('2027-01-04', 50000), despues, anotadoEn: ANOTADO }, [
      ajuste('saldo_inicial'),
    ]);

  it('si ahora había salido más antes de contar, lo guardado baja', () => {
    expect(corregir(de('2027-01-04', 60000))).toEqual([avisoDeDepositoYaSalido('2027-01-05')]);
    const movido = { antes: de('2027-01-08', 50000), despues: de('2027-01-03', 50000), anotadoEn: ANOTADO };
    expect(avisosDelDepositoCorregido(movido, [ajuste('sobrante')])).toEqual([avisoDeDepositoYaSalido('2027-01-05')]);
  });

  it('si había salido menos, lo guardado sube', () => {
    expect(corregir(de('2027-01-04', 40000))).toEqual([avisoDeDineroYaContado('2027-01-05')]);
    expect(corregir(de('2027-01-09', 50000))).toEqual([avisoDeDineroYaContado('2027-01-05')]);
  });

  it('si a la fecha del conteo no cambia, no avisa', () => {
    expect(corregir(de('2027-01-03', 50000))).toEqual([]);
  });
});

describe('un depósito anotado después del ajuste: el ajuste no lo tomó en cuenta', () => {
  const saldoInicial = [ajuste('saldo_inicial', '2027-01-05', ANTES_DE_ANOTARLO)];
  const antes = { fecha: '2027-01-03', totalCentavos: 50000 };
  const corregir = (fecha: string, totalCentavos: number) =>
    avisosDelDepositoCorregido({ antes, despues: { fecha, totalCentavos }, anotadoEn: ANOTADO }, saldoInicial);

  it('corregir la fecha a después del conteo, o al mismo día, no avisa', () => {
    expect(corregir('2027-01-09', 50000)).toEqual([]);
    expect(corregir('2027-01-05', 50000)).toEqual([]);
  });

  it('anularlo no avisa', () => {
    expect(avisosDelDepositoCambiado({ fecha: antes.fecha, anotadoEn: ANOTADO }, saldoInicial)).toEqual([]);
  });

  it('bajar su total sigue avisando que el depósito baja lo guardado', () => {
    expect(corregir('2027-01-03', 40000)).toEqual([avisoDeDepositoYaSalido('2027-01-05')]);
  });
});

describe('el día real de un pago de Planilla y un faltante ya ajustado', () => {
  const faltante = [ajuste('faltante', '2027-01-10', ANTES_DE_ANOTARLO)];
  const antes = { fecha: '2027-01-11', totalCentavos: 650000 };
  const corregir = (fecha: string, ajustes = faltante) =>
    avisosDelPagoCorregido({ antes, despues: { ...antes, fecha }, anotadoEn: ANOTADO }, ajustes);

  it('avisa si el pago pasa a antes de un conteo que se ajustó sin tomarlo en cuenta', () => {
    expect(corregir('2027-01-09')).toEqual([avisoDeFaltanteQueEraElPago('2027-01-10')]);
  });

  it('avisa también si se entregó el mismo día del conteo', () => {
    expect(corregir('2027-01-10')).toEqual([avisoDeFaltanteQueEraElPago('2027-01-10')]);
  });

  it('si el ajuste ya lo tomó en cuenta, solo avisa cuando cambia lo que había salido a ese día', () => {
    const tomado = [ajuste('faltante', '2027-01-10')];
    expect(corregir('2027-01-10', tomado)).toEqual([avisoDeFaltanteQueEraElPago('2027-01-10')]);
    expect(corregir('2027-01-12', tomado)).toEqual([]);
  });

  it('no avisa si queda después del conteo ni por un sobrante', () => {
    expect(corregir('2027-01-12')).toEqual([]);
    expect(corregir('2027-01-09', [ajuste('sobrante', '2027-01-10', ANTES_DE_ANOTARLO)])).toEqual([]);
  });
});
