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
  totalPagado: null,
  redondeoAFavor: null,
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
      expect.arrayContaining(['Cuotas y ajuste', 'Total a pagar', 'Motivo de la diferencia']),
    );
  });

  it('muestra las fechas y el motivo solo cuando existen', () => {
    expect(valores(BASE)).toContain('Presentada el');
    expect(valores(BASE)).not.toContain('Pagada el');
    const anulada = { ...BASE, estado: 'anulada' as const, fechaDeAnulacion: '2026-12-10', motivoDeAnulacion: 'Error' };
    expect(valores(anulada)).toContain('Motivo de la anulación');
  });

  const cifras = (declaracion: Declaracion) =>
    Object.fromEntries(detallesDeLaFichaDeDeclaracion(declaracion).map((d) => [d.etiqueta, d.valor]));
  const pagadaConOtrosRecargos: Declaracion = {
    ...BASE,
    estado: 'pagada',
    total: '8800.00',
    totalDeLaBoleta: '8850.00',
    recargos: '50.00',
    recargosPagados: '80.00',
    totalPagado: '8880.00',
    fechaDePago: '2026-12-19',
  };

  it('pagada con recargos distintos dice lo que se pagó, y sus cifras suman', () => {
    const vistas = cifras(pagadaConOtrosRecargos);
    expect(vistas['Cuotas y ajuste']).toContain('8,800.00');
    expect(vistas['Recargos']).toContain('80.00');
    expect(vistas['Total pagado']).toContain('8,880.00');
    expect(vistas['Boleta presentada (antes de pagar)']).toContain('8,850.00');
    expect(vistas['Total a pagar']).toBeUndefined();
    expect(detallesDeLaTarjetaDeDeclaracion(pagadaConOtrosRecargos)[1]!.valor).toContain('8,880.00');
  });

  it('anulada después de pagar sigue diciendo lo que se pagó', () => {
    const vistas = cifras({
      ...pagadaConOtrosRecargos,
      estado: 'anulada',
      fechaDeAnulacion: '2026-12-22',
      motivoDeAnulacion: 'Error',
    });
    expect(vistas['Total pagado (pago anulado)']).toContain('8,880.00');
  });

  it('presentada: cuotas y ajuste, más los recargos, menos el redondeo, dan el total a pagar', () => {
    const vistas = cifras({ ...BASE, totalDeLaBoleta: '1959.50', recargos: '10.00', redondeoAFavor: '0.50' });
    expect(vistas['Cuotas y ajuste']).toContain('1,950.00');
    expect(vistas['Redondeo a favor']).toContain('0.50');
    expect(vistas['Total a pagar']).toContain('1,959.50');
  });
});
