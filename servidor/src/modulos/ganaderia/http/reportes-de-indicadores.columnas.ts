import type { IndicadoresReproductivosDto } from '../aplicacion/casos-uso/reportes/indicadores-reproductivos.js';
import {
  conNotaDeAlcance,
  decimal,
  entero,
  legible,
  texto,
  type ExcelDeReporte,
  type FilaPlana,
} from './excel-de-reportes.js';

type PorEspecie = IndicadoresReproductivosDto['porEspecie'][number];
type Topes = IndicadoresReproductivosDto['topes'];

const esBovina = (especie: PorEspecie['especie']): boolean => especie === 'bovino' || especie === 'bubalino';

/** Las notas de cada especie: lo que se quitó del promedio y con qué tope, y la alerta de vacías al cierre. */
const notasDeLaEspecie = (fila: PorEspecie, topes: Topes): FilaPlana[] =>
  [
    `Intervalos atípicos (más de ${topes.diasMaximosDeIntervalo} d): ${fila.intervalosAtipicos}, fuera del promedio`,
    `Días abiertos atípicos (más de ${topes.diasMaximosAbiertos} d): ${fila.diasAbiertosAtipicos}, fuera del promedio`,
    `${esBovina(fila.especie) ? 'Vacas' : 'Hembras'} vacías con más de ${topes.diasDeAlerta} días al cierre: ${fila.vacasVaciasEnAlerta}`,
  ].map((nota) => ({ especie: `${legible(fila.especie)}: ${nota}` }));

const notaDeTrasladadas = (hembras: number): FilaPlana[] =>
  hembras > 0 ? [{ especie: `Hubo ${hembras} hembras trasladadas entre fincas en el período` }] : [];

const filasDeIndicadores = (datos: IndicadoresReproductivosDto): FilaPlana[] =>
  conNotaDeAlcance(
    [
      ...datos.porEspecie,
      ...(datos.notaDeNatalidad ? [{ especie: datos.notaDeNatalidad }] : []),
      ...datos.porEspecie.flatMap((fila) => notasDeLaEspecie(fila, datos.topes)),
      ...notaDeTrasladadas(datos.hembrasTrasladadas),
    ],
    datos.soloFincasAsignadas,
    'especie',
  );

export const indicadores: ExcelDeReporte<IndicadoresReproductivosDto> = {
  nombre: 'Indicadores reproductivos',
  archivo: 'indicadores-reproductivos',
  columnas: [
    ...[texto('especie', 'Especie')],
    ...[decimal('vientresPromedio', 'Vientres promedio del período (base de la natalidad)')],
    ...[entero('vientres', 'Hembras de vientre que pasaron por el período')],
    ...[entero('partosConCriaViva', 'Partos con cría viva'), entero('abortos', 'Abortos')],
    ...[texto('rotuloDeNatalidad', 'Indicador'), decimal('natalidadPorcentaje', 'Natalidad (%)')],
    ...[decimal('intervaloEntrePartosDias', 'Intervalo entre partos (días)')],
    ...[entero('hembrasConIntervalo', 'Hembras con intervalo')],
    ...[decimal('diasAbiertos', 'Días abiertos'), entero('hembrasConDiasAbiertos', 'Hembras con días abiertos')],
    ...[decimal('serviciosPorConcepcion', 'Servicios por concepción')],
    ...[entero('hembrasConServiciosPorConcepcion', 'Hembras con servicios por concepción')],
    ...[decimal('edadAlPrimerPartoMeses', 'Edad al primer parto (meses)')],
    ...[entero('hembrasConEdadAlPrimerParto', 'Hembras con edad al primer parto')],
  ],
  filas: filasDeIndicadores,
};
