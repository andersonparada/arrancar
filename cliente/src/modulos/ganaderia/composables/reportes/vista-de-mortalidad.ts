import type { FilaDeMortalidad, Mortalidad } from '../../servicios/reportes.api';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  fila,
  legible,
  nombreDeEspecie,
  nombreDePropiedad,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS = [
  ...[col('especie', 'Especie'), col('categoria', 'Categoría'), col('causa', 'Causa')],
  ...[col('muertes', 'Muertes', 'entero'), col('cabezas', 'Cabezas que estaban o entraron', 'entero')],
  col('porcentaje', '% de mortalidad', 'porcentaje'),
];

const filaDeMortalidad = (f: FilaDeMortalidad): FilaDeVista =>
  fila({
    especie: nombreDeEspecie(f.especie),
    categoria: categoriaLegible(f.categoria),
    causa: f.causa === null ? 'Todas las causas' : legible(f.causa),
    muertes: f.muertes,
    cabezas: f.cabezasQueEstuvieron,
    porcentaje: f.porcentaje,
  });

/** «Mortalidad» (§13): por categoría y causa, el porcentaje sobre las cabezas que estaban o entraron en el período. */
export function vistaDeMortalidad(datos: Mortalidad): VistaDeReporte {
  return {
    avisos: [
      ...avisosDeAlcance(datos.soloFincasAsignadas),
      'El porcentaje son las muertes entre las cabezas que había al empezar el período más las que entraron en él.',
    ],
    cifras: [],
    secciones: conFilas(
      datos.grupos.map((grupo) => ({
        titulo: nombreDePropiedad(grupo.propiedad),
        columnas: COLUMNAS,
        filas: [
          ...grupo.filas.map(filaDeMortalidad),
          fila({ categoria: 'Total de muertes', muertes: grupo.totalDeMuertes }, 'total'),
        ],
      })),
    ),
  };
}
