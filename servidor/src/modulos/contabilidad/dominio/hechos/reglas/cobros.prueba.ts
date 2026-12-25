import { describe, expect, it } from 'vitest';
import type { PlanDeHecho } from '../plan-de-hecho.js';
import { evento } from './pruebas-de-reglas.soporte.js';
import { ReglaDeCobroAnulado, ReglaDeCobroRegistrado } from './cobros.js';

const planear = (cambios: object = {}) =>
  new ReglaDeCobroRegistrado().planear(
    evento('cuentas-por-cobrar.cobro_registrado', {
      ...{ cobroId: 'cobro', clienteId: 'cliente', forma: 'directo', fecha: '2026-07-01', montoCentavos: 500 },
      ...{ destinoDelDinero: 'valores_por_depositar', saldoAFavorCentavos: 100, cuentaBancariaId: null },
      aplicaciones: [{ cargoId: 'a', montoCentavos: 400, fecha: '2026-07-01' }],
      retenciones: [],
      ...cambios,
    }),
  );
const partidasDe = (plan: PlanDeHecho) => {
  if (plan.tipo === 'partida') return [plan.partida];
  return plan.tipo === 'partidas' ? plan.partidas : [];
};
const resumen = (plan: PlanDeHecho) =>
  partidasDe(plan).map(({ fechaDelHecho, lineas }) => [
    fechaDelHecho,
    ...lineas.map(({ rol, debe, haber }) => `${rol} ${debe}/${haber}`),
  ]);

describe('el cobro', () => {
  it('entra el dinero contra Clientes y lo que sobra, contra Anticipos', () => {
    expect(resumen(planear())).toEqual([
      ['2026-07-01', 'valores_por_depositar 500/0', 'clientes 0/400', 'anticipos_de_clientes 0/100'],
    ]);
  });

  it('lo aplicado a un cargo posterior pasa por Anticipos y llega a Clientes en su fecha', () => {
    const plan = planear({ aplicaciones: [{ cargoId: 'a', montoCentavos: 400, fecha: '2026-07-05' }] });

    expect(resumen(plan)).toEqual([
      ['2026-07-01', 'valores_por_depositar 500/0', 'clientes 0/0', 'anticipos_de_clientes 0/500'],
      ['2026-07-05', 'anticipos_de_clientes 400/0', 'clientes 0/400'],
    ]);
  });

  it('a un banco sin cuenta identificada va a su cuenta propia; con cuenta, a ella', () => {
    const sinCuenta = planear({ forma: 'caja', destinoDelDinero: 'banco' });
    const conCuenta = planear({ forma: 'deposito', destinoDelDinero: 'banco', cuentaBancariaId: 'gyt' });

    expect(resumen(sinCuenta)[0]![1]).toBe('banco_sin_modulo 500/0');
    expect(resumen(conCuenta)[0]![1]).toBe('cuenta_bancaria 500/0');
  });

  it.each([
    ['con tarjeta', { destinoDelDinero: 'tarjeta_por_liquidar' }],
    ['de la cuenta de apertura', { forma: 'cuenta_de_apertura' }],
    ['con una retención sin impuesto', { retenciones: [{ montoCentavos: 1, fecha: '2026-07-01' }] }],
  ])('el %s queda a la vista, sin adivinar', (_caso, cambios) => {
    expect(planear(cambios).tipo).toBe('sin_regla');
  });

  it('anulado con la nota borrada en Bancos se cancela; si no, se reversa', () => {
    const anulado = (anulacionEnBancos: string | null) =>
      new ReglaDeCobroAnulado().planear(
        evento('cuentas-por-cobrar.cobro_anulado', {
          ...{ cobroId: 'cobro', fechaDeAnulacion: '2026-07-09', anulacionEnBancos },
        }),
      );

    expect(anulado('sin_inverso')).toMatchObject({ cancelacion: { cancelacion: { forma: 'cancelar' } } });
    expect(anulado(null)).toMatchObject({ cancelacion: { cancelacion: { forma: 'reversar' } } });
  });
});
