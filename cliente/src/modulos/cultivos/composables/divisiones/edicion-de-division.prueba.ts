import { describe, expect, it } from 'vitest';
import type { Ciclo } from '../../servicios/ciclos.api';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import {
  codigoSugerido,
  datosDeDivision,
  divisionNueva,
  indicesQueSeEnvian,
  pasarEntera,
  resumenDeDivision,
  faltaElDestino,
  opcionesDeDestinoDelNuevo,
} from './edicion-de-division';

const factores = { metrosPorVara: 0.836, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 640000 };
const ajustes = { unidadParaMostrar: 'm2', varasPorLadoDeCuerda: 25, factores } as AjustesDeSuperficie;

const ciclo = {
  codigo: 'MIL-2027',
  nombre: 'Milpa 2027',
  parcelas: [
    { parcelaId: 'p1', parcelaCodigo: 'P-1', parcelaNombre: 'Alta', areaSembradaM2: '6000.00' },
    { parcelaId: 'p2', parcelaCodigo: 'P-2', parcelaNombre: 'Baja', areaSembradaM2: '4000.00' },
  ],
} as Ciclo;

describe('codigoSugerido', () => {
  it('agrega un sufijo si cabe', () => {
    expect(codigoSugerido('MIL-2027')).toBe('MIL-2027-B');
    expect(codigoSugerido('A'.repeat(19))).toBe('');
  });
});

describe('divisionNueva', () => {
  it('propone hoy, código y nombre, con las parcelas del origen sin tocar', () => {
    const edicion = divisionNueva(ciclo, ajustes, '2027-03-15');
    expect(edicion).toMatchObject({
      abierta: true,
      fecha: '2027-03-15',
      codigo: 'MIL-2027-B',
      copiarPresupuesto: true,
    });
    expect(edicion.parcelas.map(({ cifra }) => cifra)).toEqual(['', '']);
  });
});

describe('datosDeDivision', () => {
  it('manda solo las parcelas con cifra y deja en null lo vacío', () => {
    const edicion = divisionNueva(ciclo, ajustes, '2027-03-15');
    edicion.parcelas[1] = pasarEntera(edicion.parcelas[1]!);
    const datos = datosDeDivision(edicion);
    expect(datos.parcelas).toEqual([
      { parcelaId: 'p2', cantidad: '4000.00', unidad: 'm2', varasPorLadoDeCuerda: null },
    ]);
    expect(datos).toMatchObject({
      produccionEsperada: null,
      observaciones: null,
      destinoId: null,
      copiarPresupuesto: true,
    });
  });
});

describe('indicesQueSeEnvian', () => {
  it('da el índice en pantalla de cada parcela con cifra, en el orden en que se manda', () => {
    const edicion = divisionNueva(ciclo, ajustes, '2027-03-15');
    expect(indicesQueSeEnvian(edicion)).toEqual([]);
    edicion.parcelas[1] = pasarEntera(edicion.parcelas[1]!);
    expect(indicesQueSeEnvian(edicion)).toEqual([1]);
  });
});

describe('resumenDeDivision', () => {
  it('calcula qué parte del área pasa', () => {
    const { parcelas } = divisionNueva(ciclo, ajustes);
    parcelas[1] = pasarEntera(parcelas[1]!);
    expect(resumenDeDivision(parcelas, factores)).toMatchObject({ porcentaje: '40.00', pendientes: 0 });
  });

  it('sin nada escrito no hay porcentaje, y una cifra inválida cuenta como pendiente', () => {
    const { parcelas } = divisionNueva(ciclo, ajustes);
    expect(resumenDeDivision(parcelas, factores).porcentaje).toBeNull();
    parcelas[0]!.cifra = 'abc';
    expect(resumenDeDivision(parcelas, factores)).toMatchObject({ porcentaje: null, pendientes: 1 });
  });
});

describe('destino del ciclo que nace de una división', () => {
  const opciones = [
    { valor: null, texto: 'Sin elegir' },
    { valor: 'elote', texto: 'Elote' },
  ];

  it('se pide siempre que haya alguno para elegir', () => {
    expect(opcionesDeDestinoDelNuevo(opciones)[0]).toEqual({ valor: null, texto: 'Elija el destino' });
    expect(faltaElDestino(null, opciones)).toHaveProperty('destinoId');
    expect(faltaElDestino('elote', opciones)).toEqual({});
    expect(faltaElDestino(null, [opciones[0]!])).toEqual({});
  });
});
