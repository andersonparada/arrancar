import type { GananciaDelAnimal, GananciaDePeso } from '../../servicios/reportes.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import {
  avisosDeAlcance,
  categoriaLegible,
  col,
  conFilas,
  fila,
  type FilaDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

const COLUMNAS_DE_LOTES = [
  ...[col('lote', 'Lote'), col('finca', 'Finca'), col('cabezas', 'Cabezas', 'entero')],
  ...[col('peso', 'Peso promedio (kg)', 'decimal'), col('ultimoPeso', 'Último pesaje', 'fecha')],
  ...[col('gdp', 'Ganancia diaria (kg)', 'decimal'), col('metaDePeso', '% de la meta de peso', 'porcentaje')],
  ...[col('metaDeGdp', '% de la meta de ganancia', 'porcentaje'), col('llegaria', 'Llegaría a la meta')],
];

const COLUMNAS_DE_ANIMALES = [
  ...[col('animal', 'Arete'), col('finca', 'Finca'), col('lote', 'Lote'), col('categoria', 'Categoría')],
  ...[col('pesajes', 'Pesajes', 'entero'), col('inicial', 'Peso inicial (kg)', 'decimal')],
  ...[col('final', 'Peso final (kg)', 'decimal'), col('dias', 'Días', 'entero')],
  col('gdp', 'Ganancia diaria (kg)', 'decimal'),
];

/** Cuándo llega el lote a su meta de peso a ese ritmo; 0 días es que ya la alcanzó. */
export function textoDeProyeccion(proyeccion: LoteEnLista['avance']['proyeccion']): string {
  if (!proyeccion) return '';
  return proyeccion.dias === 0 ? 'Ya la alcanzó' : `en ${proyeccion.dias.toLocaleString('es-GT')} días`;
}

const filaDelLote = (l: LoteEnLista): FilaDeVista =>
  fila({
    lote: `${l.nombre} (${l.codigo})`,
    finca: l.localidadNombre,
    cabezas: l.cabezas,
    peso: l.avance.pesoPromedioKg,
    ultimoPeso: l.avance.fechaDelUltimoPeso,
    gdp: l.avance.gananciaDiariaKg,
    metaDePeso: l.avance.porcentajeDeLaMetaDePeso,
    metaDeGdp: l.avance.porcentajeDeLaMetaDeGanancia,
    llegaria: textoDeProyeccion(l.avance.proyeccion),
  });

const filaDelAnimal = (a: GananciaDelAnimal): FilaDeVista =>
  fila({
    animal: a.arete ?? 'Sin arete',
    finca: a.localidadNombre,
    lote: a.loteNombre ?? 'Sin lote',
    categoria: categoriaLegible(a.categoria),
    pesajes: a.pesajes,
    inicial: a.pesoInicialKg,
    final: a.pesoFinalKg,
    dias: a.dias,
    gdp: a.gananciaDiariaKg,
  });

/** «Ganancia de peso» (§13): el avance de los lotes contra su plan y lo que ganó cada animal en el período. */
export function vistaDeGananciaDePeso(datos: GananciaDePeso): VistaDeReporte {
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
      { titulo: 'Avance de los lotes abiertos', columnas: COLUMNAS_DE_LOTES, filas: datos.lotes.map(filaDelLote) },
      { titulo: 'Por animal', columnas: COLUMNAS_DE_ANIMALES, filas: datos.animales.map(filaDelAnimal) },
    ]),
  };
}
