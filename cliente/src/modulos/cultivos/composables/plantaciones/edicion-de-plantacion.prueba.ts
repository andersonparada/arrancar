import { describe, expect, it } from 'vitest';
import type { Cultivo } from '../../servicios/cultivos.api';
import type { Plantacion } from '../../servicios/plantaciones.api';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import {
  cambioDePlantacion,
  cultivosParaPlantacion,
  datosDePlantacion,
  edicionDePlantacion,
  edicionNuevaDePlantacion,
  opcionesDeCultivos,
} from './edicion-de-plantacion';

const ajustes: AjustesDeSuperficie = {
  factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
  varasPorLadoDeCuerda: 25,
  unidadParaMostrar: 'manzana',
};

const plantacion: Plantacion = {
  id: 'pl1',
  codigo: 'CAFE-1',
  localidadId: 'l1',
  localidadNombre: 'Finca',
  cultivoId: 'cu1',
  cultivoNombre: 'Café',
  variedadId: 'v1',
  variedadNombre: 'Caturra',
  fechaDeSiembra: '2026-06-01',
  plantas: 5000,
  distanciamiento: '2 × 1 m',
  estado: 'en_formacion',
  fechaDeInicioDeProduccion: null,
  activoFijoId: null,
  fechaDeRetiro: null,
  causaDeRetiro: null,
  observaciones: null,
  parcelas: [{ parcelaId: 'p1', parcelaCodigo: 'P-1', parcelaNombre: 'Lote', superficieM2: '10000.00' }],
  cicloDeFormacionId: 'c1',
};

const cultivo = (cambios: Partial<Cultivo>): Cultivo => ({
  id: 'x',
  nombre: 'Cultivo',
  clase: 'permanente',
  nombreCientifico: null,
  tratamientoDeSiembra: null,
  diasDeCiclo: null,
  mesesDeFormacion: null,
  diasAPrimeraCosecha: null,
  vidaProductivaMeses: null,
  unidadDeRendimiento: null,
  rendimientoEsperado: null,
  activo: true,
  clasesDeCiclo: ['formacion', 'campana'],
  ...cambios,
});

describe('formulario de la plantación', () => {
  it('lo que se abre para editar manda solo lo descriptivo', () => {
    expect(cambioDePlantacion(edicionDePlantacion(plantacion, ajustes))).toEqual({
      variedadId: 'v1',
      plantas: 5000,
      distanciamiento: '2 × 1 m',
      observaciones: null,
    });
  });

  it('al registrar manda código en mayúscula, el nombre del ciclo de formación y las parcelas escritas', () => {
    const edicion = {
      ...edicionNuevaDePlantacion(ajustes, 'l1'),
      codigo: 'cafe-2',
      cultivoId: 'cu1',
      fechaDeSiembra: '2026-06-01',
      nombreDelCicloDeFormacion: ' Formación café ',
    };
    edicion.parcelas = [{ ...edicion.parcelas[0]!, parcelaId: 'p1', cifra: '2', unidad: 'manzana' }];
    expect(datosDePlantacion(edicion)).toMatchObject({
      codigo: 'CAFE-2',
      localidadId: 'l1',
      plantas: null,
      nombreDelCicloDeFormacion: 'Formación café',
      parcelas: [{ parcelaId: 'p1', cantidad: '2', unidad: 'manzana', varasPorLadoDeCuerda: null }],
    });
  });
});

describe('cultivos que se siembran como plantación', () => {
  it('deja los que duran y quita los anuales, los inactivos y los de ciclo productivo', () => {
    const cultivos = [
      cultivo({ id: 'a', nombre: 'Tabaco', clase: 'anual' }),
      cultivo({ id: 'b', nombre: 'Café' }),
      cultivo({ id: 'c', nombre: 'Papaya', clase: 'semipermanente', tratamientoDeSiembra: 'ciclo_productivo' }),
      cultivo({ id: 'd', nombre: 'Aguacate', tratamientoDeSiembra: 'plantacion' }),
      cultivo({ id: 'e', nombre: 'Viejo', activo: false }),
    ];
    expect(cultivosParaPlantacion(cultivos).map(({ id }) => id)).toEqual(['b', 'd']);
  });

  it('los ofrece por nombre', () => {
    const opciones = opcionesDeCultivos([
      cultivo({ id: 'b', nombre: 'Café' }),
      cultivo({ id: 'a', nombre: 'Aguacate' }),
    ]);
    expect(opciones.map(({ texto }) => texto)).toEqual(['Elija un cultivo', 'Aguacate', 'Café']);
  });
});
