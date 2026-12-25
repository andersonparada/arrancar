import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { anulacionPorErrorVacia, confirmacionDeMontoMenor, lineasDelEfectivo } from './anulacion-por-error';

beforeEach(() => setActivePinia(createPinia()));

const original = { trabajadorId: 'a', montoTotal: '500.00', diaDeRegistroDeLaEntrega: null };
const noSalio = { ...anulacionPorErrorVacia('500.00'), dinero: 'no_salio' as const };
const aOtra = (monto: string) => ({ ...anulacionPorErrorVacia(monto), dinero: 'a_otra_persona' as const });
const texto = (lineas: string[]) => lineas.join(' ');

describe('el efectivo de un anticipo que salió del dinero guardado', () => {
  it('nunca manda a depositarlo contra la caja de planilla', () => {
    for (const edicion of [noSalio, aOtra('300.00'), aOtra('500.00')]) {
      const lineas = lineasDelEfectivo(edicion, original, { bancosActivo: true, delDineroGuardado: true });

      expect(texto(lineas)).not.toContain('caja general de planilla');
    }
  });

  it('dice que vuelve a lo guardado y solo con Bancos habla de depositarlo', () => {
    const conBancos = texto(lineasDelEfectivo(noSalio, original, { bancosActivo: true, delDineroGuardado: true }));
    const sinBancos = texto(lineasDelEfectivo(noSalio, original, { bancosActivo: false, delDineroGuardado: true }));

    expect(conBancos).toContain('vuelve al dinero guardado');
    expect(conBancos).toContain('Depositar efectivo');
    expect(sinBancos).toContain('vuelve al dinero guardado');
    expect(sinBancos).not.toContain('Depositar');
  });

  it('a otra persona por lo mismo no mueve lo guardado; por menos, vuelve la diferencia', () => {
    const caja = { bancosActivo: false, delDineroGuardado: true };

    expect(texto(lineasDelEfectivo(aOtra('500.00'), original, caja))).toContain('no cambia');
    expect(texto(lineasDelEfectivo(aOtra('300.00'), original, caja))).toContain('La diferencia vuelve');
    expect(confirmacionDeMontoMenor(aOtra('300.00'), original, true)).toContain('dinero guardado de las ventas');
  });

  it('el que no salió de lo guardado sigue como antes', () => {
    const conBancos = texto(lineasDelEfectivo(noSalio, original, { bancosActivo: true }));

    expect(conBancos).toContain('caja general de planilla');
    expect(lineasDelEfectivo(noSalio, original, { bancosActivo: false })).toEqual([]);
  });
});
