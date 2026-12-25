import { describe, expect, it } from 'vitest';
import type { Ciclo } from '../../servicios/ciclos.api';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import {
  cambioDeCiclo,
  datosDeCiclo,
  edicionDeCiclo,
  edicionNuevaDeCiclo,
  llevaPlantacion,
  nombreSugerido,
  claseParaElCultivo,
  clasesQueSeOfrecen,
} from './edicion-de-ciclo';

const ajustes: AjustesDeSuperficie = {
  factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
  varasPorLadoDeCuerda: 25,
  unidadParaMostrar: 'manzana',
};

const ciclo: Ciclo = {
  id: 'c1',
  codigo: 'TAB-27',
  nombre: 'Tabaco 2027',
  localidadId: 'l1',
  localidadNombre: 'Finca',
  clase: 'anual',
  cultivoId: 'cu1',
  cultivoNombre: 'Tabaco',
  variedadId: null,
  variedadNombre: null,
  destinoId: 'd1',
  destinoNombre: 'Venta',
  plantacionId: null,
  plantacionCodigo: null,
  asociadoACicloId: null,
  divididoDeCicloId: null,
  fechaDeSiembraPlaneada: '2027-02-01',
  fechaDeSiembra: null,
  fechaDeCosechaEsperada: '2027-06-01',
  produccionEsperada: '120.0000',
  estado: 'planificado',
  fechaDeCierre: null,
  saldoInicialEn: null,
  observaciones: null,
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  parcelas: [
    {
      parcelaId: 'p1',
      parcelaCodigo: 'P-1',
      parcelaNombre: 'Potrero',
      areaSembradaM2: '6987.37',
      cantidadOriginal: '1.0000',
      unidadOriginal: 'manzana',
      varasPorLadoDeCuerda: null,
      factorDeOcupacion: '1.00',
    },
  ],
};

describe('formulario del ciclo', () => {
  it('un ciclo abierto para editar se manda igual si no se cambia nada', () => {
    const cambio = cambioDeCiclo(edicionDeCiclo(ciclo, ajustes));
    expect(cambio).toMatchObject({
      nombre: 'Tabaco 2027',
      destinoId: 'd1',
      fechaDeCosechaEsperada: '2027-06-01',
      produccionEsperada: '120.0000',
      observaciones: null,
    });
    expect(cambio.parcelas).toEqual([
      { parcelaId: 'p1', cantidad: '1.0000', unidad: 'manzana', varasPorLadoDeCuerda: null, factorDeOcupacion: null },
    ]);
  });

  it('al registrar manda el código en mayúscula y lo que no se llena como null', () => {
    const edicion = { ...edicionNuevaDeCiclo(ajustes), codigo: ' tab-27 ', clase: 'anual' as const };
    expect(datosDeCiclo(edicion)).toMatchObject({
      codigo: 'TAB-27',
      localidadId: '',
      plantacionId: null,
      fechaDeCosechaEsperada: null,
      produccionEsperada: null,
      parcelas: [],
    });
  });

  it('la plantación solo viaja en la formación y la campaña', () => {
    const base = { ...edicionNuevaDeCiclo(ajustes), plantacionId: 'pl1' };
    expect(datosDeCiclo({ ...base, clase: 'campana' }).plantacionId).toBe('pl1');
    expect(datosDeCiclo({ ...base, clase: 'formacion' }).plantacionId).toBe('pl1');
    expect(datosDeCiclo({ ...base, clase: 'anual' }).plantacionId).toBeNull();
    expect(llevaPlantacion('productivo')).toBe(false);
  });

  it('un ciclo asociado manda el factor de ocupación de sus parcelas', () => {
    const edicion = edicionDeCiclo({ ...ciclo, asociadoACicloId: 'c0' }, ajustes);
    edicion.parcelas[0]!.factorDeOcupacion = '0.5';
    expect(cambioDeCiclo(edicion).parcelas[0]?.factorDeOcupacion).toBe('0.5');
  });

  it('propone el nombre con el cultivo y el año de la siembra', () => {
    expect(nombreSugerido('Tabaco', '2027-02-01')).toBe('Tabaco 2027');
    expect(nombreSugerido('Tabaco', '')).toBe('Tabaco');
    expect(nombreSugerido(null, '')).toBe('');
  });
});

describe('clases de ciclo que se ofrecen', () => {
  const claves = (hay: boolean, actual: 'campana' | null) => clasesQueSeOfrecen(hay, actual).map(({ valor }) => valor);

  it('«Campaña» solo con una plantación en producción o si el ciclo ya es una campaña', () => {
    expect(claves(false, null)).toEqual(['anual', 'formacion', 'productivo']);
    expect(claves(true, null)).toContain('campana');
    expect(claves(false, 'campana')).toContain('campana');
  });
});

describe('clases según el cultivo', () => {
  it('ofrece solo las que el cultivo admite', () => {
    expect(clasesQueSeOfrecen(true, null, ['formacion', 'campana']).map(({ valor }) => valor)).toEqual([
      'campana',
      'formacion',
    ]);
    expect(clasesQueSeOfrecen(false, null, ['productivo']).map(({ valor }) => valor)).toEqual(['productivo']);
  });

  it('al cambiar de cultivo quita lo que no admite y pone la única posible', () => {
    expect(claseParaElCultivo('anual', ['productivo'])).toBe('productivo');
    expect(claseParaElCultivo('anual', ['formacion', 'campana'])).toBeNull();
    expect(claseParaElCultivo('formacion', ['formacion', 'campana'])).toBe('formacion');
    expect(claseParaElCultivo('anual', null)).toBe('anual');
  });
});
