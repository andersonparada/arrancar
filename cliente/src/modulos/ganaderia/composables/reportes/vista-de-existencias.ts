import type { ExistenciasDelHato, FilaDeExistencias } from '../../servicios/reportes.api';
import { NOMBRES_DE_PROPOSITO } from '../animales/textos-de-animales';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  enteroTexto,
  fila,
  nombreDeEspecie,
  type FilaDeVista,
  type SeccionDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS = [
  ...[col('finca', 'Finca'), col('especie', 'Especie'), col('categoria', 'Categoría')],
  ...[col('proposito', 'Propósito'), col('cabezas', 'Cabezas', 'entero')],
];
const COLUMNAS_EN_SOCIEDAD = [
  ...[col('finca', 'Finca'), col('especie', 'Especie'), col('categoria', 'Categoría')],
  ...[col('proposito', 'Propósito'), col('porcentaje', '% de la empresa'), col('cabezas', 'Cabezas', 'entero')],
];

const filaDeExistencias =
  (enFincaAjena: ReadonlySet<string>) =>
  (f: FilaDeExistencias): FilaDeVista =>
    fila({
      finca: enFincaAjena.has(f.localidadId) ? `${f.localidadNombre} (finca ajena)` : f.localidadNombre,
      especie: nombreDeEspecie(f.especie),
      categoria: categoriaLegible(f.categoria),
      proposito: NOMBRES_DE_PROPOSITO[f.proposito] ?? f.proposito,
      porcentaje: f.porcentajePropio ? `${f.porcentajePropio} %` : '',
      cabezas: f.cabezas,
    });

function seccionDePropias(datos: ExistenciasDelHato): SeccionDeVista {
  const ajenas = new Set(datos.enFincaAjena.map((f) => f.localidadId));
  const subtotal = fila({ finca: 'De ellas, en finca ajena', cabezas: datos.totales.enFincaAjena }, 'subtotal');
  return {
    titulo: 'Propias de la empresa',
    columnas: COLUMNAS,
    filas: datos.propias.length
      ? [
          ...datos.propias.map(filaDeExistencias(ajenas)),
          fila({ finca: 'Total propias', cabezas: datos.totales.propias }, 'total'),
          subtotal,
        ]
      : [],
    vacio: 'La empresa no tenía cabezas propias en esa fecha.',
  };
}

const seccionDeOtros = (titulo: string, filas: FilaDeExistencias[], columnas = COLUMNAS): SeccionDeVista => ({
  titulo,
  columnas,
  filas: filas.map(filaDeExistencias(new Set())),
});

/** «Existencias de ganado a una fecha» (§13): lo propio aparte de lo que está en sociedad y de lo ajeno en la finca. */
export function vistaDeExistencias(datos: ExistenciasDelHato): VistaDeReporte {
  const { totales } = datos;
  return {
    avisos: [...avisosDeAlcance(datos.soloFincasAsignadas), datos.aviso],
    cifras: [
      { etiqueta: 'Cabezas propias', valor: enteroTexto(totales.propias), destacada: true },
      { etiqueta: 'De ellas, en finca ajena', valor: enteroTexto(totales.enFincaAjena) },
      { etiqueta: 'En sociedad', valor: enteroTexto(totales.enSociedad) },
      { etiqueta: 'Ajeno en la finca (no es de la empresa)', valor: enteroTexto(totales.ajenoEnLaFinca) },
    ],
    secciones: conFilas([
      seccionDePropias(datos),
      seccionDeOtros('En sociedad', datos.enSociedad, COLUMNAS_EN_SOCIEDAD),
      seccionDeOtros('Ajeno en la finca (no es de la empresa)', datos.ajenoEnLaFinca),
    ]),
  };
}
