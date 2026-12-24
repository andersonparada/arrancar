import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Ordeno } from '../../servicios/leche.api';
import {
  datosDeOrdeno,
  entregaNueva,
  erroresDeOrdeno,
  ordenoNuevo,
  ordenoParaCorregir,
  repartoDeLeche,
  turnoDeLaHora,
  type EdicionDeOrdeno,
} from './edicion-de-ordeno';
import { aCentilitros, centilitrosOCero, deCentilitros } from './litros';

beforeEach(() => setActivePinia(createPinia()));

const base = (cambios: Partial<EdicionDeOrdeno> = {}): EdicionDeOrdeno => ({
  ...ordenoNuevo('2026-12-01', 'manana'),
  litrosTotales: '100',
  ...cambios,
});

describe('litros', () => {
  it('entiende la coma de miles y no adivina una coma mal puesta', () => {
    expect(aCentilitros('1,000.5')).toBe(100050);
    expect(aCentilitros('1,00')).toBeNull();
    expect(aCentilitros('12.5')).toBe(1250);
    expect(aCentilitros(' 0.07 ')).toBe(7);
    expect(aCentilitros('')).toBeNull();
    expect(aCentilitros('1.234')).toBeNull();
    expect(aCentilitros('-3')).toBeNull();
    expect(aCentilitros('abc')).toBeNull();
  });

  it('un destino vacío vale cero', () => {
    expect(centilitrosOCero('')).toBe(0);
    expect(centilitrosOCero('x')).toBeNull();
    expect(deCentilitros(1250)).toBe('12.50');
  });

  it('suma sin errores de decimales', () => {
    expect(aCentilitros('0.1')! + aCentilitros('0.2')!).toBe(aCentilitros('0.3'));
  });
});

describe('ordeño del día', () => {
  it('el turno sugerido es la mañana antes del mediodía y la tarde después', () => {
    expect(turnoDeLaHora(6)).toBe('manana');
    expect(turnoDeLaHora(12)).toBe('tarde');
  });

  it('la merma es lo que falta para que los destinos sumen el total', () => {
    const edicion = base({
      litrosATerneros: '10',
      litrosDescartados: '5.5',
      entregas: [{ ...entregaNueva(), comprador: 'La planta', litros: '80' }],
    });
    expect(repartoDeLeche(edicion)).toMatchObject({ entregada: 8000, merma: 450 });
  });

  it('la leche entregada sale de la suma de las entregas', () => {
    const edicion = base({
      entregas: [
        { ...entregaNueva(), comprador: 'A', litros: '30' },
        { ...entregaNueva(), compradorId: 't1', litros: '20.25' },
      ],
    });
    expect(datosDeOrdeno(edicion)).toMatchObject({ litrosEntregados: '50.25', litrosMerma: '49.75' });
  });

  it('avisa cuando los destinos pasan del total y no deja guardar', () => {
    const edicion = base({ litrosATerneros: '120' });
    expect(erroresDeOrdeno(edicion).litrosTotales).toContain('20.00 L');
    expect(datosDeOrdeno(edicion)).toBeNull();
  });

  it('pide los litros totales y la fecha', () => {
    expect(erroresDeOrdeno(base({ litrosTotales: '', fecha: '' }))).toMatchObject({
      litrosTotales: expect.any(String),
      fecha: expect.any(String),
    });
  });

  it('cada entrega pide comprador (por tercero o por nombre) y litros', () => {
    const errores = erroresDeOrdeno(base({ entregas: [entregaNueva()] }));
    expect(errores['entregas.0.comprador']).toBeDefined();
    expect(errores['entregas.0.litros']).toBeDefined();
  });

  it('manda el nombre solo cuando no hay tercero y los destinos vacíos como cero', () => {
    const datos = datosDeOrdeno(
      base({
        hembras: '12',
        entregas: [
          { compradorId: 't1', comprador: 'viejo', litros: '40', referencia: ' B-1 ' },
          { compradorId: null, comprador: ' Doña Ana ', litros: '10', referencia: '' },
        ],
      }),
    );
    expect(datos).toMatchObject({
      hembrasOrdenadas: 12,
      litrosATerneros: '0.00',
      entregas: [
        { compradorId: 't1', comprador: null, referencia: 'B-1' },
        { compradorId: null, comprador: 'Doña Ana', referencia: null },
      ],
    });
  });

  it('al corregir deja vacíos los destinos en cero y vuelve a armar lo mismo', () => {
    const ordeno: Ordeno = {
      id: 'o1',
      localidadId: 'f1',
      fecha: '2026-12-01',
      especie: 'caprino',
      turno: 'tarde',
      hembrasOrdenadas: 8,
      litrosTotales: '100.00',
      litrosEntregados: '90.00',
      litrosATerneros: '10.00',
      litrosConsumoInterno: '0.00',
      litrosDescartados: '0.00',
      litrosMerma: '0.00',
      observaciones: null,
      entregas: [{ id: 'e1', compradorId: null, comprador: 'La planta', litros: '90.00', referencia: null }],
    };
    const edicion = ordenoParaCorregir(ordeno);
    expect(edicion).toMatchObject({ id: 'o1', litrosConsumoInterno: '', litrosATerneros: '10', hembras: '8' });
    expect(datosDeOrdeno(edicion)).toMatchObject({
      litrosEntregados: '90.00',
      litrosMerma: '0.00',
      especie: 'caprino',
    });
  });
});

describe('ordeño en botellas con redondeo', () => {
  const botella = { tipo: 'botella', litrosPorUnidad: 0.75 } as const;
  const suma = (...valores: string[]) => valores.reduce((total, valor) => total + aCentilitros(valor)!, 0);

  it('dos entregas de media botella: lo entregado es la suma de las entregas ya en litros', () => {
    const edicion = base({
      litrosTotales: '21',
      entregas: [
        { ...entregaNueva(), comprador: 'A', litros: '10.5' },
        { ...entregaNueva(), comprador: 'B', litros: '10.5' },
      ],
    });
    const datos = datosDeOrdeno(edicion, botella)!;
    expect(datos.entregas.map((e) => e.litros)).toEqual(['7.88', '7.88']);
    expect(datos.litrosEntregados).toBe('15.76');
    expect(suma(datos.litrosEntregados, datos.litrosMerma)).toBe(aCentilitros(datos.litrosTotales));
  });

  it('destinos fraccionarios: el total cuadra con los destinos y la merma nunca es negativa', () => {
    const edicion = base({
      litrosTotales: '21',
      litrosATerneros: '10.5',
      litrosDescartados: '10.5',
    });
    const datos = datosDeOrdeno(edicion, botella)!;
    expect(Number(datos.litrosMerma)).toBeGreaterThanOrEqual(0);
    expect(suma(datos.litrosATerneros, datos.litrosDescartados, datos.litrosMerma)).toBe(
      aCentilitros(datos.litrosTotales),
    );
  });
});
