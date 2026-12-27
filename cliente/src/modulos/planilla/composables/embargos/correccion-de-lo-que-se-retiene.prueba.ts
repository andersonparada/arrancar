import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { edicionDe } from '../descuentos/edicion-de-descuento';
import {
  correccionDeLoQuePide,
  erroresDeLoQuePide,
  partesDeLoRetenido,
  resumenDeLoQuePide,
  type EdicionDeLoRetenido,
} from './correccion-de-lo-que-se-retiene';

const orden = (cambios: Partial<Descuento> = {}) =>
  ({
    id: 'o1',
    clase: 'embargo_alimentos',
    estado: 'vigente',
    descontado: '650.00',
    forma: 'cuota',
    cuota: '650.00',
    porcentaje: null,
    montoTotal: '5000.00',
    enLaLiquidacion: 'hasta_el_limite',
    montoEnLaLiquidacion: null,
    ...cambios,
  }) as unknown as Descuento;

const escrito = (cambios: Partial<EdicionDeLoRetenido> = {}): EdicionDeLoRetenido => ({
  edicion: { ...edicionDe(orden(), 'Berta'), cuota: '500.00' },
  documentoDeRespaldo: 'Oficio 1',
  motivo: 'La cuota quedó mal escrita',
  quePaso: 'siempre',
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('corregir lo que se retiene', () => {
  it('solo se ofrece en la orden que ya retuvo y sigue vigente o cubierta', () => {
    expect(partesDeLoRetenido(orden()).map(({ valor }) => valor)).toEqual(['lo_que_pide', 'clase']);
    expect(partesDeLoRetenido(orden({ descontado: '0.00' }))).toEqual([]);
    expect(partesDeLoRetenido(orden({ estado: 'terminado', terminadoPor: null }))).toEqual([]);
    expect(partesDeLoRetenido(orden({ clase: 'embargo_comun' })).map(({ texto }) => texto)).toContain(
      'Sí eran alimentos: es una pensión',
    );
    expect(partesDeLoRetenido(orden({ descontado: '0.00', aplicado: true }))).toHaveLength(2);
  });

  it('primero pregunta si el juez la cambió, y entonces no deja corregir', () => {
    expect(erroresDeLoQuePide(escrito({ quePaso: null }), orden())).toHaveProperty('quePaso');
    expect(erroresDeLoQuePide(escrito({ quePaso: 'juez' }), orden()).quePaso).toContain('no se corrige');
  });

  it('pide el papel y el motivo, y que algo cambie', () => {
    expect(erroresDeLoQuePide(escrito(), orden())).toEqual({});
    const sinPapel = escrito({ documentoDeRespaldo: '', motivo: 'corto' });
    expect(Object.keys(erroresDeLoQuePide(sinPapel, orden()))).toEqual(['documentoDeRespaldo', 'motivo']);
    const igual = escrito({ edicion: edicionDe(orden(), 'Berta') });
    expect(erroresDeLoQuePide(igual, orden())).toHaveProperty('cuota');
  });

  it('envía solo lo que la forma usa y lo resume con lo de antes', () => {
    expect(correccionDeLoQuePide(escrito())).toMatchObject({
      forma: 'cuota',
      cuota: '500',
      porcentaje: null,
      montoTotal: '5000',
      documentoDeRespaldo: 'Oficio 1',
    });
    const resumen = resumenDeLoQuePide(escrito(), orden(), 'Berta');
    expect(resumen).toMatch(/650\.00 por planilla.*quedará.*500\.00 por planilla/);
  });
});
