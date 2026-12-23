import { describe, expect, it } from 'vitest';
import {
  avisoTrasElIngreso,
  impedimentoParaLaCartera,
  pendientesDe,
  saldoAFavorPendiente,
  type ComponentesDelSaldoAFavor,
} from './saldo-sin-cartera.js';

const porCobrar = {
  porCobrar: 0,
  bajasVigentes: 0,
  rebajasDeNotas: 0,
  retencionesVigentes: 0,
  retencionesAlRegistrar: 0,
};
const aFavor: ComponentesDelSaldoAFavor = {
  vigente: true,
  tipo: 'factura',
  alRegistrar: 0,
  alAnular: 0,
  bajasVigentes: 0,
};

describe('saldoAFavorPendiente', () => {
  it('una nota vigente deja a favor lo de su registro, menos lo ya ingresado', () => {
    const nota = { ...aFavor, tipo: 'nota_de_credito' as const, alRegistrar: 5000, bajasVigentes: 2000 };

    expect(saldoAFavorPendiente(nota)).toBe(3000);
  });

  it('la anulación de una nota cancela su saldo a favor', () => {
    const nota = { ...aFavor, tipo: 'nota_de_credito' as const, vigente: false, alRegistrar: 5000, alAnular: 5000 };

    expect(saldoAFavorPendiente(nota)).toBe(0);
  });

  it('una factura anulada de contado puede quedar a favor del cliente', () => {
    expect(saldoAFavorPendiente({ ...aFavor, vigente: false, alAnular: 11200 })).toBe(11200);
  });
});

describe('pendientesDe', () => {
  it('lo por cobrar de un documento vigente sale por su saldo, no por el total', () => {
    const pendientes = pendientesDe({ porCobrar: { ...porCobrar, porCobrar: 8000, rebajasDeNotas: 3000 }, aFavor });

    expect(pendientes).toEqual([{ clase: 'por_cobrar_sin_cartera', saldo: 5000 }]);
  });

  it('un documento anulado ya no debe nada', () => {
    const anulado = { porCobrar: { ...porCobrar, porCobrar: 8000 }, aFavor: { ...aFavor, vigente: false } };

    expect(pendientesDe(anulado)).toEqual([]);
  });

  it('si la cartera recibió de más, sale con saldo negativo y con el motivo por el que no se ingresa', () => {
    const deMas = { porCobrar: { ...porCobrar, porCobrar: 8000, bajasVigentes: 9800 }, aFavor };

    expect(pendientesDe(deMas)).toEqual([{ clase: 'por_cobrar_sin_cartera', saldo: -1800 }]);
    expect(impedimentoParaLaCartera({ tipo: 'factura', clienteId: 'c', saldoCentavos: -1800 })).toBe(
      'La cartera tiene Q18.00 de más de esta factura.',
    );
    expect(avisoTrasElIngreso(1800)).toEqual(['Quedan Q18.00 por ingresar en «Por cobrar sin cartera».']);
  });

  it('sin saldo no hay pendiente', () => {
    expect(pendientesDe({ porCobrar: { ...porCobrar, porCobrar: 800, bajasVigentes: 800 }, aFavor })).toEqual([]);
  });
});

describe('impedimentoParaLaCartera', () => {
  it('sin cliente, o de un tipo que no es cartera, no entra', () => {
    expect(impedimentoParaLaCartera({ tipo: 'factura', clienteId: null })).toContain('no tiene cliente');
    expect(impedimentoParaLaCartera({ tipo: 'recibo', clienteId: 'c' })).toContain('no entran');
    expect(impedimentoParaLaCartera({ tipo: 'factura', clienteId: 'c' })).toBeNull();
  });
});
