import type { AnimalAjeno, FilaDeGanadoAjeno, GanadoAjeno } from '../../servicios/reportes.api';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  enteroTexto,
  fila,
  nombreDePropiedad,
  type FilaDeVista,
  type SeccionDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS_POR_PROPIETARIO = [
  ...[col('finca', 'Finca'), col('propietario', 'Propietario'), col('propiedad', 'Propiedad')],
  ...[col('porcentaje', '% de la empresa'), col('cabezas', 'Cabezas', 'entero')],
  ...[col('cabezasDia', 'Cabezas-día', 'entero'), col('cabezasMes', 'Cabezas-mes', 'decimal')],
  ...[col('criasAlPie', 'Crías al pie (cabezas-día)', 'entero'), col('porCategoria', 'Por categoría')],
];

const COLUMNAS_DEL_DETALLE = [
  ...[col('propietario', 'Propietario'), col('arete', 'Arete'), col('entrada', 'Entrada', 'fecha')],
  ...[col('salida', 'Salida', 'fecha'), col('cabezasDia', 'Cabezas-día', 'entero')],
  col('criasAlPie', 'Crías al pie (cabezas-día)', 'entero'),
];

const SIN_PROPIETARIO = 'Sin propietario anotado';

const filaDelPropietario = (f: FilaDeGanadoAjeno): FilaDeVista =>
  fila({
    finca: f.localidadNombre,
    propietario: f.propietario ?? SIN_PROPIETARIO,
    propiedad: nombreDePropiedad(f.propiedad),
    porcentaje: f.porcentajePropio ? `${f.porcentajePropio} %` : '',
    cabezas: f.cabezas,
    cabezasDia: f.cabezasDia,
    cabezasMes: f.cabezasMes,
    criasAlPie: f.criasAlPie,
    porCategoria: f.porCategoria.map((c) => `${categoriaLegible(c.categoria)}: ${c.cabezasDia}`).join('; '),
  });

const filaDelAnimal = (propietario: string | null) => (a: AnimalAjeno) =>
  fila({
    propietario: propietario ?? SIN_PROPIETARIO,
    arete: a.arete ?? 'Sin arete',
    entrada: a.entrada,
    salida: a.salida ?? 'Sigue en la finca',
    cabezasDia: a.cabezasDia,
    criasAlPie: a.criasAlPie,
  });

function seccionDelResumen(datos: GanadoAjeno): SeccionDeVista {
  const total = fila(
    {
      propietario: 'Total',
      cabezasDia: datos.totalDeCabezasDia,
      cabezasMes: datos.totalDeCabezasMes,
      criasAlPie: datos.totalDeCriasAlPie,
    },
    'total',
  );
  return {
    titulo: 'Por propietario',
    columnas: COLUMNAS_POR_PROPIETARIO,
    filas: datos.filas.length ? [...datos.filas.map(filaDelPropietario), total] : [],
    vacio: 'No hubo ganado de otros en la finca en este período.',
  };
}

/** «Ganado ajeno en la finca» (§13): cabezas-día y cabezas-mes por propietario, con el detalle por animal. */
export function vistaDeGanadoAjeno(datos: GanadoAjeno): VistaDeReporte {
  return {
    avisos: [
      ...avisosDeAlcance(datos.soloFincasAsignadas),
      'Los días cuentan el de entrada y no el de salida; un mes son 30 cabezas-día.',
    ],
    cifras: [
      { etiqueta: 'Cabezas-día', valor: enteroTexto(datos.totalDeCabezasDia), destacada: true },
      { etiqueta: 'Cabezas-mes', valor: datos.totalDeCabezasMes.toLocaleString('es-GT', { maximumFractionDigits: 2 }) },
      { etiqueta: 'Crías al pie (cabezas-día)', valor: enteroTexto(datos.totalDeCriasAlPie) },
    ],
    secciones: conFilas([
      seccionDelResumen(datos),
      {
        titulo: 'Detalle por animal',
        columnas: COLUMNAS_DEL_DETALLE,
        filas: datos.filas.flatMap((f) => f.animales.map(filaDelAnimal(f.propietario))),
      },
    ]),
  };
}
