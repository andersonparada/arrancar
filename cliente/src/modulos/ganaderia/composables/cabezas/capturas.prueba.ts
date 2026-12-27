import { describe, expect, it } from 'vitest';
import {
  diferenciaNueva,
  diferenciasDeLotes,
  erroresDeDiferencia,
  datosDelFaltanteDeLote,
} from '../conteos/edicion-de-diferencia';
import { datosDeLineas, edicionDeLineas } from '../conteos/edicion-de-lineas';
import { numeroDeLaVariable, valoresPorEspecie } from '../configuracion/valores-por-especie';
import { datosDeBaja, erroresDeBaja, bajaNueva, resumenDeBaja } from '../salidas/edicion-de-baja';
import { compraNueva, datosDeCompra } from '../salidas/edicion-de-compra';
import { resumenDeCompra } from '../salidas/resumen-de-compra';
import { datosDeVenta, resumenDeVenta, ventaNueva } from '../salidas/edicion-de-venta';
import { queFalta, edicionDeTrasladoNuevo } from '../traslados/edicion-de-traslado';
import { datosDeCabezasQueViajan } from '../traslados/traslado-de-cabezas';
import { datosDeMuertes, erroresDeMuertes, muertesNuevas, resumenDeMuertes } from './edicion-de-muertes';
import { erroresDePaso, pasoNuevo } from './edicion-de-movimientos';
import { lineaNueva } from './lineas-de-lote';

const enKilos = (texto: string) => Number(texto);
const HOY = '2026-01-10';
const muertes = (extra: object) => ({ ...muertesNuevas(HOY, 'oveja'), ...extra });
const renglon = { ...lineaNueva('l1', 'oveja'), cabezas: '4' };

describe('muertes del día', () => {
  it('pide al menos una muerte o un descarte, y no pide causa antes de que el servidor la pida', () => {
    expect(erroresDeMuertes(muertes({}), false).muertes).toBeDefined();
    expect(erroresDeMuertes(muertes({ muertes: '2' }), false)).toEqual({});
    expect(erroresDeMuertes(muertes({ muertes: '2', pideCausa: true }), false).causa).toBeDefined();
  });
  it('los descartes solos con causa van como eutanasia', () => {
    expect(datosDeMuertes(muertes({ descartes: '3', pideCausa: true })).causa).toBe('eutanasia');
    expect(datosDeMuertes(muertes({ muertes: '1' }))).toMatchObject({ muertes: 1, descartes: 0, causa: null });
  });
  it('dice cuántas quedan', () => {
    expect(resumenDeMuertes(muertes({ muertes: '1', descartes: '2' }), 'Galera', 10)).toContain('Quedan 7 cabezas.');
    expect(resumenDeMuertes(muertes({ muertes: '1' }), 'Galera', 10)).toContain('Se anota 1 muerte en Galera');
    expect(resumenDeMuertes(muertes({ muertes: '11' }), 'Galera', 10)).toContain('Solo hay 10 cabezas.');
  });
});

describe('pasar cabezas', () => {
  it('no deja pasar más de las que hay ni quedarse igual', () => {
    const paso = { ...pasoNuevo(HOY, 'oveja', 'l1'), cabezas: '5' };
    const errores = erroresDePaso(paso, 'l1', 3);
    expect(errores.cabezas).toMatch(/Solo quedan 3/);
    expect(errores.categoriaDestino).toBeDefined();
  });
});

describe('salidas por cabezas', () => {
  it('la baja manda el lote y no el animal', () => {
    const baja = { ...bajaNueva(null, HOY), porCabezas: true, tipo: 'robo' as const, detalleDeCausa: 'Faltan' };
    expect(erroresDeBaja(baja)).toMatchObject({ loteId: expect.any(String), cabezas: expect.any(String) });
    const completa = { ...baja, loteId: 'l1', categoria: 'oveja', cabezas: '2' };
    expect(datosDeBaja(completa, enKilos)).toMatchObject({ loteId: 'l1', categoria: 'oveja', cabezas: 2 });
    expect(datosDeBaja(completa, enKilos)).not.toHaveProperty('animalId');
    expect(resumenDeBaja(completa, 'Galera')).toContain('2 cabezas de Galera');
  });
  it('la venta manda renglones y habla de cabezas', () => {
    const venta = { ...ventaNueva(HOY), porCabezas: true, lineas: [renglon], cliente: 'Ana', precioTotal: '100' };
    expect(datosDeVenta(venta, { enKilos, unidad: 'lb' })).toMatchObject({
      animalIds: [],
      lineasDeLote: [{ cabezas: 4 }],
    });
    expect(resumenDeVenta(venta, 'Ana')).toContain('4 cabezas');
  });
});

describe('compra por cabezas', () => {
  it('no pide potrero ni animales y manda los renglones', () => {
    const compra = {
      ...compraNueva('ovino', HOY),
      porCabezas: true,
      lineas: [renglon],
      localidadId: 'f1',
      proveedor: 'Don Luis',
    };
    expect(datosDeCompra(compra, enKilos, true)).toMatchObject({ animales: [], lineasDeLote: [{ cabezas: 4 }] });
    expect(resumenDeCompra(compra, { finca: null, vendedor: null })).toContain('4 cabezas compradas a Don Luis');
  });
});

describe('traslado de un lote por cabezas', () => {
  const lotes = [{ id: 'l1', nombre: 'Uno', localidadId: 'f1', cabezas: 10, manejo: 'por_cabezas' as const }];
  const edicion = () => ({
    ...edicionDeTrasladoNuevo(HOY),
    queSeMueve: 'lote' as const,
    loteId: 'l1',
    localidadDeDestinoId: 'f2',
  });
  it('completo no lleva renglones; una parte pide cuántas y a qué lote', () => {
    expect(queFalta(edicion(), lotes, true)).toBeNull();
    const parte = edicion();
    parte.cabezas = { parte: true, partes: { oveja: '3' }, loteDeDestinoId: null, saldos: [] };
    expect(queFalta(parte, lotes)).toMatch(/No hay tantas/);
    parte.cabezas.saldos = [{ categoria: 'oveja', cabezas: 5 }];
    expect(queFalta(parte, lotes)).toMatch(/Elija el lote/);
    parte.cabezas.loteDeDestinoId = 'l2';
    expect(queFalta(parte, lotes)).toBeNull();
    expect(datosDeCabezasQueViajan(parte.cabezas)).toEqual({
      lineas: [{ categoria: 'oveja', cabezas: 3 }],
      loteDeDestinoId: 'l2',
    });
  });
  it('dentro de la misma finca manda a «Pasar cabezas»', () => {
    expect(queFalta({ ...edicion(), localidadDeDestinoId: 'f1' }, lotes)).toMatch(/Pasar cabezas/);
  });
});

describe('conteo de lotes por cabezas', () => {
  const linea = {
    loteId: 'l1',
    loteCodigo: 'L-1',
    parcelaId: null,
    especie: 'ovino' as const,
    categoria: 'oveja',
    propiedad: 'propio' as const,
    cabezasContadas: 8,
    cabezasRegistradas: 10,
    diferencia: -2,
  };
  it('guardar lo contado no pierde el lote ni le pone potrero', () => {
    const edicion = edicionDeLineas([linea as never], 'potrero');
    expect(datosDeLineas(edicion)).toEqual([expect.objectContaining({ loteId: 'l1', parcelaId: null })]);
  });
  it('lo que falta se confirma hasta la diferencia y con lo que pasó', () => {
    expect(diferenciasDeLotes([linea as never])).toHaveLength(1);
    const falta = diferenciaNueva(linea as never);
    expect(falta.cabezas).toBe('2');
    expect(erroresDeDiferencia({ ...falta, cabezas: '3' })).toMatchObject({ cabezas: expect.any(String) });
    expect(datosDelFaltanteDeLote({ ...falta, detalle: 'Perro' })).toMatchObject({ cabezas: 2, tipo: 'extravio' });
  });
});

describe('topes de mortalidad', () => {
  it('admiten 0 y el porcentaje, decimales', () => {
    const porcentaje = numeroDeLaVariable('ganaderia.lotes.mortalidad_sin_causa_porcentaje');
    const textos = { ave: '0.5', ovino: '0' } as never;
    expect(valoresPorEspecie(textos, porcentaje)).toEqual({ ave: 0.5, ovino: 0 });
    expect(valoresPorEspecie(textos, numeroDeLaVariable('ganaderia.lotes.mortalidad_sin_causa_cabezas'))).toBeNull();
    expect(valoresPorEspecie({ bovino: '0' } as never)).toBeNull();
  });
});
