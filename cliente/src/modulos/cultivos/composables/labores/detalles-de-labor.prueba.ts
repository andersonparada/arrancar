import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Labor } from '../../servicios/labores.api';
import { costoTotalDeLabor, resumenDeAnulacionDeLabor, resumenDeLabor } from './detalles-de-labor';

const labor = {
  anio: 2026,
  numero: 15,
  fecha: '2026-05-04',
  cicloCodigo: 'C-1',
  tipoDeLaborNombre: 'Siembra',
  jornales: '2',
  parcelaCodigo: null,
  estado: 'registrada',
  motivoDeAnulacion: null,
  costoDeJornales: '200.10',
  cargaLaboral: '60.05',
} as unknown as Labor;

describe('costo de una labor', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('suma jornales, prestaciones y cuotas en centavos', () => {
    expect(costoTotalDeLabor(labor)).toBe('260.15');
  });

  it('sin costos para quien no los ve, no hay costo', () => {
    expect(costoTotalDeLabor({ ...labor, costoDeJornales: null, cargaLaboral: null })).toBeNull();
  });

  it('sin carga laboral el costo son los jornales', () => {
    expect(costoTotalDeLabor({ ...labor, cargaLaboral: null })).toBe('200.10');
  });

  it('la tarjeta y la anulación dicen el mismo total que se revierte', () => {
    const costo = resumenDeLabor(labor).find(({ etiqueta }) => etiqueta === 'Costo');

    expect(costo?.valor).toContain('260.15');
    expect(resumenDeAnulacionDeLabor(labor)).toContain('260.15');
  });
});

describe('una labor anotada en El día de la cuadrilla', () => {
  const delDia = { ...labor, origenDeJornales: 'planilla' as const, unidades: '180.00', unidad: 'caja' };
  const valores = (conPlanilla: boolean) => resumenDeLabor(delDia, conPlanilla).map(({ valor }) => String(valor));

  it('dice quién la paga y dónde se corrige', () => {
    expect(valores(true).join('|')).toContain('Lo paga Planilla');
    expect(valores(true).join('|')).toContain('corríjala allí');
    expect(valores(true).join('|')).toContain('180.00 caja');
  });

  it('sin Planilla no nombra nada de ella', () => {
    expect(valores(false).join('|')).not.toMatch(/Planilla|cuadrilla/);
  });
});
