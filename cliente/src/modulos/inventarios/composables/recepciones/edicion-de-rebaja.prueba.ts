import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import { conFlete, datosDeRebaja, erroresDeRebaja, rebajaNueva, resumenDeRebaja } from './edicion-de-rebaja';

const nota = { lineaId: 'n1', numeroDeLinea: 1, documento: 'NC-5', pendiente: '80.00' } as LineaPorRecibir;
const recibida = () => rebajaNueva(nota, '2026-11-23', { origenes: ['recepciones'] });
const flete = (lineaId: string, neto: string, propuesta: string) => ({
  ...{ lineaId, documento: 'F-1', numeroDeLinea: 1, descripcion: null },
  ...{ repartido: '200.00', rebajado: '0.00', neto, propuesta },
});

beforeEach(() => setActivePinia(createPinia()));

describe('rebaja de costo', () => {
  it('abre con todo lo que la nota puede rebajar y repartida por valor', () => {
    expect(recibida()).toMatchObject({ monto: '80.00', base: 'valor', pendiente: '80.00' });
  });

  it('el monto no pasa de lo que la nota puede rebajar', () => {
    const edicion = recibida();
    edicion.monto = '80.01';
    expect(erroresDeRebaja(edicion).monto).toMatch(/solo puede rebajar/);
    edicion.monto = '0';
    expect(erroresDeRebaja(edicion).monto).toMatch(/mayor que cero/);
    edicion.monto = '79.99';
    expect(erroresDeRebaja(edicion)).toEqual({});
  });

  it('manda el monto recortado y qué rebaja, y el resumen explica el reparto', () => {
    const edicion = { ...recibida(), monto: ' 50.00 ', base: 'cantidad' as const };
    expect(datosDeRebaja(edicion)).toMatchObject({ monto: '50.00', sobre: { tipo: 'recepciones' } });
    expect(resumenDeRebaja(edicion)).toMatch(/según la cantidad.*No mueve existencias/);
  });

  it('sobre el saldo inicial pide marcar renglones', () => {
    const edicion = rebajaNueva(nota, '2026-11-23', { origenes: ['saldos_iniciales'] });
    expect(erroresDeRebaja(edicion).saldos).toMatch(/al menos un renglón/);
    edicion.elegidos = ['s1'];
    expect(datosDeRebaja(edicion).sobre).toEqual({ tipo: 'saldos_iniciales', movimientoIds: ['s1'] });
  });

  it('en un flete propone su parte, no pasa de lo que queda repartido y no habla de base', () => {
    const fletes = [flete('f1', '30.00', '30.00'), flete('f2', '200.00', '80.00')];
    const edicion = rebajaNueva(nota, '2026-11-23', { origenes: ['costo_adicional'], fletes });
    expect(edicion.monto).toBe('30.00');
    expect(erroresDeRebaja({ ...edicion, monto: '30.01' }).monto).toMatch(/solo puede rebajar/);
    expect(conFlete(edicion, 'f2').monto).toBe('80.00');
    expect(datosDeRebaja(edicion).sobre).toEqual({ tipo: 'costo_adicional', lineaId: 'f1' });
    expect(resumenDeRebaja(edicion)).toMatch(/del flete/);
  });
});
