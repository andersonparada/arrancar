/** Lo que el recorrido de la primera finca encontró mal dicho al pagar lo retenido. */
import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { FaltaInformar, Retencion } from '../../servicios/retenciones.tipos';
import { erroresDeInforme, informeVacio } from '../orden/edicion-de-informe';
import { agrupar, estaFrenada, filtrarLineas } from './grupos-de-retencion';
import { avisoDeUrgentes, explicacionesDeLaLinea, sePuedePedirLiberacion } from './textos-de-retenciones';

beforeEach(() => setActivePinia(createPinia()));

const parte = (monto: string | null, puedePagar: boolean) => ({
  monto,
  puedePagar,
  conExcepcion: false,
  porQueNo: [],
});

const linea = (cambios: Partial<Retencion> = {}): Retencion =>
  ({
    ...{ lineaId: 'l1', descuentoId: 'd1', clase: 'embargo_comun', beneficiario: { id: 'b', nombre: 'Luis' } },
    ...{ retenido: '100.00', pagado: '0.00', frenado: '0.00', sinDisputa: parte('100.00', true) },
    ...{ liberada: parte('0.00', false), frenos: [], avisos: [], situacion: null, impedimento: null },
    liberacionFrenada: null,
    ...cambios,
  }) as Retencion;

const sinMontos = linea({
  ...{ retenido: null, pagado: null, frenado: null, frenos: ['no_pagar'] },
  ...{ sinDisputa: parte(null, false), liberada: parte(null, false) },
});

describe('sin permiso de ver montos', () => {
  it('no dice «se puede pagar Q 0.00»', () => {
    expect(agrupar([sinMontos])[0]!.sePuedePagar).toBeNull();
  });

  it('dice qué frena y sale en «En disputa», sin ofrecer la liberación', () => {
    expect(explicacionesDeLaLinea(sinMontos)[0]).toContain('Hay una orden de no pagar.');
    expect(estaFrenada(sinMontos)).toBe(true);
    expect(filtrarLineas([sinMontos], 'en_disputa')).toHaveLength(1);
    expect(sePuedePedirLiberacion(sinMontos)).toBe(false);
  });
});

describe('textos que se contradecían', () => {
  it('lo de una orden por error no dice que falta una resolución', () => {
    const porError = linea({ frenado: '5.00', situacion: 'orden_por_error', frenos: ['alimentos_lo_alcanzan'] });
    expect(explicacionesDeLaLinea(porError).join(' ')).not.toContain('resolución del juzgado');
  });

  it('tras el cese con una parte liberada, no prohíbe entregar todo', () => {
    const enParte = linea({ frenado: '40.00', situacion: 'tras_el_cese', liberada: parte('60.00', true) });
    expect(explicacionesDeLaLinea(enParte).join(' ')).toContain('Ya se autorizó liberar una parte; lo demás no');
  });
});

describe('lo urgente a la vista', () => {
  const pendiente = (urgente: boolean) =>
    ({ urgente, referencia: 'EMB-1', trabajador: { id: 't', nombre: 'Juan' } }) as FaltaInformar;

  it('nombra la orden y la persona; sin nada urgente no dice nada', () => {
    expect(avisoDeUrgentes([pendiente(true)])).toBe('Urgente: falta informar al juzgado. EMB-1 de Juan.');
    expect(avisoDeUrgentes([pendiente(false)])).toBeNull();
  });
});

describe('informe al juzgado', () => {
  it('las notas largas se marcan antes de enviar', () => {
    const informe = { ...informeVacio('2026-12-26'), asunto: 'otro' as const, medio: 'correo' as const };
    expect(erroresDeInforme({ ...informe, notas: 'a'.repeat(301) }, '2026-12-26')).toHaveProperty('notas');
    expect(erroresDeInforme({ ...informe, notas: 'a'.repeat(300) }, '2026-12-26')).toEqual({});
  });
});
