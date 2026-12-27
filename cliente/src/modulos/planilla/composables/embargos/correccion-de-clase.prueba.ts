import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { AVISO_DE_LA_PENSION, erroresDelCierre, cierreAbierto } from '../descuentos/cierre-de-descuento';
import { edicionDe } from '../descuentos/edicion-de-descuento';
import { textoDeLiberar } from '../retenciones/textos-de-retenciones';
import { casillaDeAutorizar } from './casilla-de-autorizar';
import {
  correccionDeClase,
  erroresDeLaClase,
  faltanteDeLaFicha,
  notaDelFaltante,
  textoDelFaltante,
  type EdicionDeClase,
} from './correccion-de-clase';
import { efectoDeAutorizar, tituloDeAutorizacion } from './textos-de-autorizaciones';

const orden = (cambios: Partial<Descuento> = {}) =>
  ({
    id: 'o1',
    clase: 'embargo_comun',
    estado: 'vigente',
    forma: 'cuota',
    cuota: '500.00',
    enLaLiquidacion: 'no_alcanza',
    ...cambios,
  }) as unknown as Descuento;

const escrito = (cambios: Partial<EdicionDeClase> = {}): EdicionDeClase => ({
  descuento: orden(),
  edicion: {
    ...edicionDe(orden(), 'Berta'),
    inicioSegunElOficio: 'no_lo_dice',
    traeAtrasos: 'no_los_ordena',
    alcanzaLoRetenido: 'no_lo_dice',
  },
  documentoDeRespaldo: 'Oficio 47',
  motivo: 'El oficio siempre dijo pensión',
  quePaso: 'siempre',
  indemnizacion: 'no',
  resolucionId: null,
  ...cambios,
});

const cambio = { anterior: { clase: 'embargo_comun' }, nuevo: { clase: 'embargo_alimentos' } };

beforeEach(() => setActivePinia(createPinia()));

const linea = {
  lineaId: 'l',
  periodoDesde: '2026-03-02',
  periodoHasta: '2026-03-08',
  retenido: '875.00',
  leTocaba: '1275.00',
  falto: '400.00',
};

describe('corregir un embargo común que era una pensión', () => {
  it('pregunta qué pasó y la indemnización, y no corrige lo que el juez cambió', () => {
    expect(erroresDeLaClase(escrito())).toEqual({});
    expect(erroresDeLaClase(escrito({ quePaso: 'juez' })).quePaso).toContain('no se corrige');
    expect(erroresDeLaClase(escrito({ indemnizacion: null }))).toHaveProperty('indemnizacion');
  });

  it('manda lo que dice el oficio; en el otro sentido, solo el respaldo', () => {
    expect(correccionDeClase(escrito()).alimentos).toMatchObject({
      inicioSegunElOficio: 'no_lo_dice',
      alimentosAtrasadosDesde: null,
      alcanzaIndemnizacion: false,
    });
    const alComun = escrito({ descuento: orden({ clase: 'embargo_alimentos' }), quePaso: null });
    expect(erroresDeLaClase(alComun)).toEqual({});
    expect(correccionDeClase(alComun)).not.toHaveProperty('alimentos');
  });

  it('quien autoriza lee que es una pensión', () => {
    const solicitud = { tipo: 'corregir_clase' as const, cambio, monto: null, resolucionId: null, causa: null };

    expect(tituloDeAutorizacion(solicitud)).toBe('Corregir: era una pensión de alimentos');
    expect(efectoDeAutorizar(solicitud)).toContain('no se le devuelve');
    expect(casillaDeAutorizar(solicitud)).toContain('es por alimentos');
  });

  it('dice lo que faltó retener y que no se le descuenta', () => {
    expect(textoDelFaltante({ lineas: [], total: '0.00' })).toBeNull();
    expect(textoDelFaltante({ lineas: [linea], total: '400.00' })).toContain('No se lo descuente');
  });

  it('explica cuando lo que faltó no es la resta de las dos cifras del período', () => {
    expect(notaDelFaltante({ lineas: [linea], total: '400.00' })).toBeNull();
    expect(notaDelFaltante({ lineas: [{ ...linea, falto: '250.00' }], total: '250.00' })).toContain('mismo mes');
  });

  it('la ficha lo sigue mostrando después de autorizar', () => {
    const faltante = { lineas: [linea], total: '400.00' };
    const corregida = { de: 'embargo_comun', a: 'embargo_alimentos', autorizadoEl: '', pidio: '', autorizo: null };

    expect(faltanteDeLaFicha({ cambios: [corregida], faltante }, 'embargo_alimentos')).toBe(faltante);
    expect(faltanteDeLaFicha({ cambios: [], faltante }, 'embargo_alimentos')).toBeNull();
    expect(faltanteDeLaFicha({ cambios: [corregida], faltante }, 'embargo_comun')).toBeNull();
  });
});

describe('terminar por error un embargo común', () => {
  it('pide confirmar que no era una pensión', () => {
    const cierre = { ...cierreAbierto('terminar', orden(), { persona: 'Berta' }), porErrorDeRegistro: true };

    expect(erroresDelCierre(cierre)).toHaveProperty('noEraPension');
    expect(erroresDelCierre({ ...cierre, noEraPension: true })).not.toHaveProperty('noEraPension');
    expect(AVISO_DE_LA_PENSION).toContain('corrija la clase');
  });
});

describe('lo que se puede pasar a otra orden', () => {
  it('no se llama pedir liberación', () => {
    const linea = { puedePasarse: true, frenado: '0.00', porPagar: '100.00' };

    expect(textoDeLiberar(linea as never)).toBe('Pasar lo retenido a la otra orden');
    expect(textoDeLiberar({ ...linea, puedePasarse: false } as never)).toBe('Pedir liberación');
  });
});
