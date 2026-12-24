import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ExistenciaParaDescargar } from '../../servicios/referencias-de-inventario.api';
import {
  datosDeSuministro,
  erroresDeSuministro,
  kilosDeSuministro,
  opcionesDeAlimentos,
  resumenDeSuministro,
  suministroNuevo,
  type EdicionDeSuministro,
} from './edicion-de-suministro';

const concentrado: ExistenciaParaDescargar = {
  bodegaId: 'b1',
  articuloId: 'a1',
  articuloCodigo: 'CON',
  articuloNombre: 'Concentrado',
  loteId: null,
  loteCodigo: null,
  cantidad: '20.000',
  unidadBaseNombre: 'saco',
};
const sal: ExistenciaParaDescargar = {
  ...concentrado,
  articuloId: 'a2',
  articuloNombre: 'Sal mineral',
  loteId: 'l9',
  loteCodigo: 'L-9',
};

const llena = (extra: Partial<EdicionDeSuministro> = {}): EdicionDeSuministro => ({
  ...suministroNuevo('lote-1', '2026-12-10'),
  bodegaId: 'b1',
  existencia: 'a1|',
  cantidad: '3',
  ...extra,
});

beforeEach(() => setActivePinia(createPinia()));

describe('edición del suministro de alimento', () => {
  it('sin nada dice qué falta, campo por campo', () => {
    const errores = erroresDeSuministro(suministroNuevo(null, '2026-12-10'));
    expect(Object.keys(errores)).toEqual(['loteId', 'bodegaId', 'cantidad']);
  });

  it('con bodega pide el alimento', () => {
    expect(erroresDeSuministro(llena({ existencia: null }))).toHaveProperty('existencia');
  });

  it('los kilos son opcionales, pero si se escriben deben servir', () => {
    expect(erroresDeSuministro(llena({ kilos: '' }))).toEqual({});
    expect(erroresDeSuministro(llena({ kilos: '138.5' }))).toEqual({});
    expect(erroresDeSuministro(llena({ kilos: '0' }))).toHaveProperty('kilos');
    expect(kilosDeSuministro('1.234')).toBeNull();
  });

  it('arma los datos con el artículo y el lote de inventario del alimento elegido', () => {
    const datos = datosDeSuministro(llena({ existencia: 'a2|l9', cantidad: '2.5', kilos: '115' }), [concentrado, sal]);
    expect(datos).toEqual({
      fecha: '2026-12-10',
      articuloId: 'a2',
      bodegaId: 'b1',
      cantidad: '2.5',
      kilos: '115',
      loteId: 'l9',
      observaciones: null,
    });
  });

  it('no arma datos si el alimento ya no está en la bodega', () => {
    expect(datosDeSuministro(llena({ existencia: 'a2|l9' }), [concentrado])).toBeNull();
  });

  it('ofrece los alimentos por nombre, con lo que hay', () => {
    const textos = opcionesDeAlimentos([sal, concentrado]).map((o) => o.texto);
    expect(textos[0]).toBe('Elija el alimento');
    expect(textos[1]).toContain('Concentrado');
    expect(textos[2]).toContain('lote L-9');
  });

  it('el resumen dice qué se da, a qué lote y de qué bodega sale', () => {
    const texto = resumenDeSuministro(llena(), { alimento: concentrado, bodega: 'Central', lote: 'Engorde 1' });
    expect(texto).toContain('Concentrado al lote Engorde 1');
    expect(texto).toContain('bodega Central');
    expect(resumenDeSuministro(llena({ cantidad: '' }), { alimento: concentrado, bodega: null, lote: null })).toBe('');
  });
});
