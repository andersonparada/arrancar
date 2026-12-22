import { pesoDelReporte, type UnidadesDeReporte } from './unidades-de-reporte';
import type { GananciaDelAnimal, GananciaDePeso } from '../../servicios/reportes.api';
import type { LoteConAvance } from '../../servicios/lotes.api';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  fila,
  type ColumnaDeVista,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS_DE_LOTES = (u: string): ColumnaDeVista[] => [
  ...[col('lote', 'Lote'), col('finca', 'Finca'), col('cabezas', 'Cabezas', 'entero')],
  ...[col('peso', `Peso promedio (${u})`, 'decimal'), col('ultimoPeso', 'Último pesaje', 'fecha')],
  ...[col('gdp', `Ganancia diaria (${u}/día)`, 'decimal'), col('metaDePeso', '% de la meta de peso', 'porcentaje')],
  ...[col('metaDeGdp', '% de la meta de ganancia', 'porcentaje'), col('llegaria', 'Llegaría a la meta')],
];

const COLUMNAS_DE_ANIMALES = (u: string): ColumnaDeVista[] => [
  ...[col('animal', 'Arete'), col('finca', 'Finca'), col('lote', 'Lote'), col('categoria', 'Categoría')],
  ...[col('pesajes', 'Pesajes', 'entero'), col('inicial', `Peso inicial (${u})`, 'decimal')],
  ...[col('final', `Peso final (${u})`, 'decimal'), col('dias', 'Días', 'entero')],
  col('gdp', `Ganancia diaria (${u}/día)`, 'decimal'),
];

/** Cuándo llega el lote a su meta de peso a ese ritmo; 0 días es que ya la alcanzó. */
export function textoDeProyeccion(proyeccion: LoteConAvance['avance']['proyeccion']): string {
  if (!proyeccion) return '';
  return proyeccion.dias === 0 ? 'Ya la alcanzó' : `en ${proyeccion.dias.toLocaleString('es-GT')} días`;
}

const filaDelLote = (l: LoteConAvance, u: UnidadesDeReporte): FilaDeVista =>
  fila({
    lote: `${l.nombre} (${l.codigo})`,
    finca: l.localidadNombre,
    cabezas: l.cabezas,
    peso: pesoDelReporte(l.avance.pesoPromedioKg, u),
    ultimoPeso: l.avance.fechaDelUltimoPeso,
    gdp: pesoDelReporte(l.avance.gananciaDiariaKg, u),
    metaDePeso: l.avance.porcentajeDeLaMetaDePeso,
    metaDeGdp: l.avance.porcentajeDeLaMetaDeGanancia,
    llegaria: textoDeProyeccion(l.avance.proyeccion),
  });

const filaDelAnimal = (a: GananciaDelAnimal, u: UnidadesDeReporte): FilaDeVista =>
  fila({
    animal: a.arete ?? 'Sin arete',
    finca: a.localidadNombre,
    lote: a.loteNombre ?? 'Sin lote',
    categoria: categoriaLegible(a.categoria),
    pesajes: a.pesajes,
    inicial: pesoDelReporte(a.pesoInicialKg, u),
    final: pesoDelReporte(a.pesoFinalKg, u),
    dias: a.dias,
    gdp: pesoDelReporte(a.gananciaDiariaKg, u),
  });

/** «Ganancia de peso» (§13): el avance de los lotes contra su plan y lo que ganó cada animal en el período. */
export function vistaDeGananciaDePeso(datos: GananciaDePeso, unidades: UnidadesDeReporte): VistaDeReporte {
  const sinGanancia = datos.animales.some((a) => a.gananciaDiariaKg === null);
  return {
    avisos: [
      ...avisosDeAlcance(datos.soloFincasAsignadas),
      ...(sinGanancia
        ? ['Un animal sin ganancia diaria tuvo un solo pesaje o muy pocos días entre el primero y el último.']
        : []),
    ],
    cifras: [],
    secciones: conFilas([
      {
        titulo: 'Avance de los lotes abiertos',
        columnas: COLUMNAS_DE_LOTES(unidades.peso),
        filas: datos.lotes.map((l) => filaDelLote(l, unidades)),
      },
      {
        titulo: 'Por animal',
        columnas: COLUMNAS_DE_ANIMALES(unidades.peso),
        filas: datos.animales.map((a) => filaDelAnimal(a, unidades)),
      },
    ]),
  };
}
