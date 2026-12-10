import { describe, expect, it } from 'vitest';
import type { ParcelaParaSembrar } from '../../servicios/referencias-de-siembra.api';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import {
  opcionesDeParcelas,
  parcelasDeRenglones,
  quedanParcelasPorAgregar,
  renglonDeParcela,
  renglonNuevo,
  sumaDeRenglones,
  superficiesDeRenglones,
  vistaDeLaSuma,
} from './edicion-de-parcelas';

const ajustes: AjustesDeSuperficie = {
  factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
  varasPorLadoDeCuerda: 25,
  unidadParaMostrar: 'manzana',
};

const parcela = (id: string, codigo: string): ParcelaParaSembrar => ({
  id,
  codigo,
  nombre: `Parcela ${codigo}`,
  localidadId: 'l1',
  superficieUtilM2: null,
  activo: true,
});

describe('renglones de parcela', () => {
  it('un renglón nuevo usa la unidad de la empresa', () => {
    expect(renglonNuevo(ajustes)).toMatchObject({ parcelaId: null, unidad: 'manzana', cifra: '' });
  });

  it('un renglón vacío no viaja', () => {
    expect(superficiesDeRenglones([renglonNuevo(ajustes)])).toEqual([]);
  });

  it('manda la cifra tal como se escribió, con su unidad', () => {
    const renglon = { ...renglonNuevo(ajustes), parcelaId: 'p1', cifra: ' 2.5 ' };
    expect(superficiesDeRenglones([renglon])).toEqual([
      { parcelaId: 'p1', cantidad: '2.5', unidad: 'manzana', varasPorLadoDeCuerda: null },
    ]);
  });

  it('las varas por lado solo viajan con la cuerda', () => {
    const renglon = {
      ...renglonNuevo(ajustes),
      parcelaId: 'p1',
      cifra: '10',
      unidad: 'cuerda' as const,
      varasPorLadoDeCuerda: '40',
    };
    expect(superficiesDeRenglones([renglon])[0]).toMatchObject({ unidad: 'cuerda', varasPorLadoDeCuerda: 40 });
  });

  it('el factor de ocupación solo viaja en un ciclo asociado', () => {
    const renglon = { ...renglonNuevo(ajustes), parcelaId: 'p1', cifra: '1', factorDeOcupacion: '0.5' };
    expect(parcelasDeRenglones([renglon], true)[0]?.factorDeOcupacion).toBe('0.5');
    expect(parcelasDeRenglones([renglon], false)[0]?.factorDeOcupacion).toBeNull();
  });

  it('lo guardado se vuelve a mostrar como se escribió, o en m² si no hay cifra original', () => {
    const base = { parcelaId: 'p1', areaSembradaM2: '6987.37', varasPorLadoDeCuerda: null };
    const conOriginal = renglonDeParcela({ ...base, cantidadOriginal: '1.0000', unidadOriginal: 'manzana' }, ajustes);
    expect(conOriginal).toMatchObject({ cifra: '1.0000', unidad: 'manzana' });
    const sinOriginal = renglonDeParcela({ ...base, cantidadOriginal: null, unidadOriginal: null }, ajustes);
    expect(sinOriginal).toMatchObject({ cifra: '6987.37', unidad: 'm2' });
  });
});

describe('suma de superficies', () => {
  it('suma en m² lo que ya se puede convertir y cuenta lo que falta', () => {
    const renglones = [
      { ...renglonNuevo(ajustes), parcelaId: 'p1', cifra: '100', unidad: 'm2' as const },
      { ...renglonNuevo(ajustes), parcelaId: 'p2', cifra: '50.5', unidad: 'm2' as const },
      { ...renglonNuevo(ajustes), parcelaId: 'p3', cifra: 'x', unidad: 'm2' as const },
    ];
    expect(sumaDeRenglones(renglones, ajustes.factores)).toEqual({ centesimas: 15050, pendientes: 1 });
  });

  it('la vista de la suma trae m², hectáreas y manzanas; sin nada, no hay vista', () => {
    const renglon = { ...renglonNuevo(ajustes), parcelaId: 'p1', cifra: '10000', unidad: 'm2' as const };
    const { vista } = vistaDeLaSuma([renglon], ajustes);
    expect(vista?.equivalencias.map(({ unidad }) => unidad)).toEqual(['m2', 'hectarea', 'manzana']);
    expect(vistaDeLaSuma([renglonNuevo(ajustes)], ajustes).vista).toBeNull();
  });
});

describe('parcelas para elegir', () => {
  const parcelas = [parcela('p2', 'P-10'), parcela('p1', 'P-2'), parcela('p3', 'P-3')];

  it('van por código, sin las que ya están en otro renglón, y conservan la del propio renglón', () => {
    const renglones = [
      { ...renglonNuevo(ajustes), parcelaId: 'p1' },
      { ...renglonNuevo(ajustes), parcelaId: 'p3' },
    ];
    expect(opcionesDeParcelas(parcelas, renglones, 'p1').map(({ valor }) => valor)).toEqual([null, 'p1', 'p2']);
  });

  it('avisa si ya no queda ninguna por agregar', () => {
    const todas = parcelas.map(({ id }) => ({ ...renglonNuevo(ajustes), parcelaId: id }));
    expect(quedanParcelasPorAgregar(parcelas, todas)).toBe(false);
    expect(quedanParcelasPorAgregar(parcelas, todas.slice(1))).toBe(true);
  });
});
