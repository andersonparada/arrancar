import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Declaracion } from '../../servicios/declaraciones.tipos';
import {
  detallesDeLaFichaDeDeclaracion,
  detallesDeLaTarjetaDeDeclaracion,
  tituloDeLaDeclaracion,
} from './detalles-de-declaracion';

const BASE: Declaracion = {
  id: 'd1',
  mes: '2026-11-01',
  estado: 'presentada',
  cifrasOcultas: false,
  trabajadores: 4,
  base: '10000.00',
  laboral: '483.00',
  patronal: '1267.00',
  irtra: '100.00',
  intecap: '100.00',
  total: '1950.00',
  ajusteEstimado: '0.00',
  ajusteMaximo: '0.00',
  ajuste: '0.00',
  totalDeLaBoleta: '1950.00',
  recargos: '0.00',
  recargosPagados: null,
  motivoDelAjuste: null,
  numeroDePlanillaIgss: 'PL-99',
  fechaDePresentacion: '2026-12-02',
  fechaDePago: null,
  observaciones: null,
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  altas: 1,
  bajas: 0,
  avisos: [],
};

const valores = (declaracion: Declaracion) => detallesDeLaFichaDeDeclaracion(declaracion).map((d) => d.etiqueta);

beforeEach(() => setActivePinia(createPinia()));

describe('detalles de la declaración', () => {
  it('titula con el mes en mayúscula inicial', () => {
    expect(tituloDeLaDeclaracion('2026-11-01')).toBe('Noviembre de 2026');
  });

  it('no muestra dinero a quien no ve montos', () => {
    const sinDinero = { ajusteEstimado: null, ajusteMaximo: null, ajuste: null, totalDeLaBoleta: null, recargos: null };
    const cuotas = { base: null, laboral: null, patronal: null, irtra: null, intecap: null, total: null };
    const sinMontos = { ...BASE, ...cuotas, ...sinDinero };
    expect(valores(sinMontos)).not.toContain('Total a pagar');
    expect(detallesDeLaTarjetaDeDeclaracion(sinMontos).map((d) => d.etiqueta)).toEqual([
      'Personas',
      'Planilla del IGSS',
    ]);
  });

  it('sin las cifras muestra número y fechas, sin conteos, dinero ni motivo vacío', () => {
    const oculta: Declaracion = {
      ...BASE,
      estado: 'anulada',
      cifrasOcultas: true,
      trabajadores: null,
      base: null,
      laboral: null,
      patronal: null,
      irtra: null,
      intecap: null,
      total: null,
      ajuste: null,
      ajusteEstimado: null,
      totalDeLaBoleta: null,
      recargos: null,
      altas: null,
      bajas: null,
      fechaDeAnulacion: '2026-12-10',
    };
    expect(valores(oculta)).toEqual(['Cifras', 'Planilla del IGSS', 'Presentada el', 'Fecha de anulación']);
    expect(detallesDeLaTarjetaDeDeclaracion(oculta).map((d) => d.etiqueta)).toEqual(['Cifras', 'Planilla del IGSS']);
  });

  it('preparada muestra el ajuste como estimado; presentada, la boleta del portal', () => {
    const preparada = { ...BASE, estado: 'preparada' as const, ajusteEstimado: '365.60', totalDeLaBoleta: null };
    expect(valores(preparada)).toContain('Ajuste a la cuota mínima (estimado: manda la cifra del portal)');
    expect(valores(preparada)).not.toContain('Total a pagar');
    expect(valores({ ...BASE, motivoDelAjuste: 'Otro' })).toEqual(
      expect.arrayContaining(['Total a pagar', 'Boleta del portal', 'Motivo de la diferencia']),
    );
  });

  it('muestra las fechas y el motivo solo cuando existen', () => {
    expect(valores(BASE)).toContain('Presentada el');
    expect(valores(BASE)).not.toContain('Pagada el');
    const anulada = { ...BASE, estado: 'anulada' as const, fechaDeAnulacion: '2026-12-10', motivoDeAnulacion: 'Error' };
    expect(valores(anulada)).toContain('Motivo de la anulación');
  });
});
