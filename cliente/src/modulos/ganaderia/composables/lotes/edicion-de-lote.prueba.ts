import { describe, expect, it } from 'vitest';
import type { FichaDeLote } from '../../servicios/lotes.api';
import {
  datosDeEdicionDeLote,
  datosDeLote,
  edicionDeLote,
  edicionDeLoteNuevo,
  problemasDeManejo,
  finalidadesPara,
} from './edicion-de-lote';
import { resumenDeLaAccion } from './usar-acciones-del-lote';

const lote: FichaDeLote = {
  id: 'lote-1',
  codigo: 'L-01',
  nombre: 'Levante 1',
  localidadId: 'finca-1',
  localidadNombre: 'La Loma',
  especie: 'bovino',
  finalidad: 'levante',
  fechaDeInicio: '2026-01-15',
  pesoMetaKg: '350.00',
  gdpMetaKg: '0.800',
  fechaObjetivo: '2026-09-01',
  estado: 'abierto',
  fechaDeCierre: null,
  observaciones: null,
  cabezas: 3,
  animales: [],
};

describe('formulario de lotes', () => {
  it('lo que se abre para corregir se manda igual, sin la finca ni la especie', () => {
    const datos = datosDeEdicionDeLote(edicionDeLote(lote));
    expect(datos).toEqual({
      codigo: 'L-01',
      nombre: 'Levante 1',
      finalidad: 'levante',
      fechaDeInicio: '2026-01-15',
      pesoMetaKg: '350.00',
      gdpMetaKg: '0.800',
      fechaObjetivo: '2026-09-01',
      observaciones: null,
    });
    expect(datos).not.toHaveProperty('localidadId');
    expect(datos).not.toHaveProperty('especie');
  });

  it('un lote nuevo empieza hoy, de levante y sin finca', () => {
    expect(edicionDeLoteNuevo('bubalino', '2026-12-09')).toMatchObject({
      id: null,
      especie: 'bubalino',
      finalidad: 'levante',
      fechaDeInicio: '2026-12-09',
      localidadId: null,
    });
  });

  it('al registrar se manda la finca y la especie, y las metas vacías van como null', () => {
    const edicion = { ...edicionDeLoteNuevo('bovino', '2026-12-09'), localidadId: 'finca-1', codigo: ' L-02 ' };
    expect(datosDeLote(edicion)).toMatchObject({
      localidadId: 'finca-1',
      especie: 'bovino',
      codigo: 'L-02',
      pesoMetaKg: null,
      gdpMetaKg: null,
      fechaObjetivo: null,
    });
  });
});

describe('metas del plan en la unidad de la empresa', () => {
  it('en libras se muestran convertidas y se mandan en kilos', () => {
    const edicion = edicionDeLote(lote, 'lb');
    expect(edicion.pesoMeta).toBe('771.62');
    expect(edicion.gdpMeta).toBe('1.764');
    const datos = datosDeEdicionDeLote(edicion, 'lb');
    expect(datos.pesoMetaKg).toBe('350.00');
    expect(datos.gdpMetaKg).toBe('0.800');
  });

  it('una meta nueva escrita en libras viaja en kilos, y vacía va null', () => {
    const nuevo = { ...edicionDeLoteNuevo('bovino', '2026-12-09'), pesoMeta: '1100', localidadId: 'f' };
    expect(datosDeLote(nuevo, 'lb').pesoMetaKg).toBe('498.95');
    expect(datosDeLote(nuevo, 'lb').gdpMetaKg).toBeNull();
  });
});

describe('resumen de las acciones del lote', () => {
  const animal = (id: string, loteId: string | null) => ({
    id,
    arete: id,
    nombre: null,
    categoria: 'novillo',
    localidadId: 'finca-1',
    localidadNombre: 'La Loma',
    parcelaNombre: null,
    loteId,
    loteNombre: null,
  });

  it('cerrar avisa si todavía quedan animales', () => {
    expect(resumenDeLaAccion('cerrar', lote, { salen: [], entran: [] })).toContain('todavía tiene 3 animales');
    expect(resumenDeLaAccion('cerrar', { ...lote, cabezas: 0 }, { salen: [], entran: [] })).toContain('queda cerrado');
  });

  it('sacar cuenta los marcados', () => {
    expect(resumenDeLaAccion('sacar', lote, { salen: ['a1'], entran: [] })).toBe(
      'Saldrá 1 animal de «Levante 1»; queda en su finca, sin lote.',
    );
  });

  it('agregar avisa cuántos vienen de otro lote', () => {
    const entran = [animal('a1', null), animal('a2', 'otro'), animal('a3', 'lote-1')];
    expect(resumenDeLaAccion('agregar', lote, { salen: [], entran })).toBe(
      'Entrarán 3 animales a «Levante 1». 1 salen de su lote actual.',
    );
  });
});

describe('metas con decimales de más o negativas (NUM-2)', () => {
  it('viajan como se escribieron para que el servidor las rechace', () => {
    const datos = datosDeEdicionDeLote({ ...edicionDeLote(lote), pesoMeta: '350.555', gdpMeta: '-1' });
    expect([datos.pesoMetaKg, datos.gdpMetaKg]).toEqual(['350.555', '-1']);
  });
});

describe('la instalación del lote', () => {
  const base = { ...edicionDeLoteNuevo('bovino', '2026-12-09'), localidadId: 'finca-1' };
  const guardada = { id: 'corral', nombre: 'Corral 1' };

  it('sin instalación no viaja nada', () => {
    expect(datosDeLote(base)).not.toHaveProperty('instalacionId');
  });

  it('viaja la elegida, y quitar la que tenía viaja como null', () => {
    expect(datosDeLote({ ...base, instalacionId: 'corral' }).instalacionId).toBe('corral');
    expect(datosDeEdicionDeLote({ ...base, instalacionGuardada: guardada }).instalacionId).toBeNull();
  });
});

describe('la finalidad de postura', () => {
  it('todavía no se ofrece, pero no se le quita al lote que ya la tiene', () => {
    expect(finalidadesPara('ave')).not.toHaveProperty('postura');
    expect(finalidadesPara('ave', 'postura')).toHaveProperty('postura', 'Postura');
  });
});

describe('el manejo de un lote nuevo', () => {
  it('en ovejas, cabras y cerdos se elige: no viene propuesto', () => {
    const cerdos = edicionDeLoteNuevo('porcino', '2026-12-09');

    expect(cerdos.manejo).toBeNull();
    expect(problemasDeManejo(cerdos)).toEqual({ manejo: 'Elija cómo se lleva el lote.' });
    expect(problemasDeManejo({ ...cerdos, manejo: 'por_cabezas' })).toEqual({});
  });

  it('las aves van por cabezas y el ganado mayor no lo pide', () => {
    expect(problemasDeManejo(edicionDeLoteNuevo('ave'))).toEqual({});
    expect(datosDeLote(edicionDeLoteNuevo('ave')).manejo).toBe('por_cabezas');
    expect(problemasDeManejo(edicionDeLoteNuevo('bovino'))).toEqual({});
  });
});
