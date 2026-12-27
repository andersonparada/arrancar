import { soloBovinos } from '../textos-por-especie';
import type { IndicadoresDeUnaEspecie, IndicadoresReproductivos } from '../../servicios/reportes.api';
import {
  avisosDeAlcance,
  col,
  conFilas,
  enteroTexto,
  fila,
  nombreDeEspecie,
  type FilaDeVista,
  type SeccionDeVista,
  type VistaDeReporte,
} from './vista-de-reporte';

type Topes = IndicadoresReproductivos['topes'];

const COLUMNAS = [
  ...[
    col('indicador', 'Indicador'),
    col('valor', 'Valor', 'decimal'),
    col('hembras', 'Hembras que lo dieron', 'entero'),
  ],
  col('atipicos', 'Atípicos fuera del promedio', 'entero'),
];

/** Un indicador; los que son promedio dicen con cuántas hembras se sacó y cuántos atípicos quedaron fuera. */
const indicador = (nombre: string, valor: number | null, hembras?: [number, number?]): FilaDeVista =>
  fila({ indicador: nombre, valor, hembras: hembras?.[0], atipicos: hembras?.[1] });

/** Una fila por indicador; cada promedio lleva al lado las hembras que lo dieron y los atípicos que se dejaron fuera. */
function filasDeLaEspecie(e: IndicadoresDeUnaEspecie, topes: Topes): FilaDeVista[] {
  const alerta = e.vacasVaciasEnAlerta;
  return [
    indicador('Vientres promedio del período (base de la natalidad)', e.vientresPromedio),
    indicador('Hembras de vientre que pasaron por el período', e.vientres),
    indicador('Partos con cría viva', e.partosConCriaViva),
    indicador('Abortos', e.abortos),
    indicador(`${e.rotuloDeNatalidad} (natalidad, %)`, e.natalidadPorcentaje),
    indicador('Intervalo entre partos (días)', e.intervaloEntrePartosDias, [
      e.hembrasConIntervalo,
      e.intervalosAtipicos,
    ]),
    indicador('Días abiertos', e.diasAbiertos, [e.hembrasConDiasAbiertos, e.diasAbiertosAtipicos]),
    indicador('Servicios por concepción', e.serviciosPorConcepcion, [e.hembrasConServiciosPorConcepcion]),
    indicador('Edad al primer parto (meses)', e.edadAlPrimerPartoMeses, [e.hembrasConEdadAlPrimerParto]),
    fila(
      {
        indicador: `${soloBovinos([e.especie]) ? 'Vacas vacías' : 'Hembras vacías'} con más de ${topes.diasDeAlerta} días desde su último parto`,
        valor: alerta,
      },
      alerta > 0 ? 'alerta' : undefined,
    ),
  ];
}

const seccionDeLaEspecie =
  (topes: Topes) =>
  (e: IndicadoresDeUnaEspecie): SeccionDeVista => ({
    titulo: nombreDeEspecie(e.especie),
    columnas: COLUMNAS,
    filas: filasDeLaEspecie(e, topes),
  });

/** Con traslados entre fincas, la natalidad de una finca se lee junto con la de la empresa; sin traslados no se dice nada. */
export function avisoDeTrasladadas(hembras: number): string[] {
  if (hembras <= 0) return [];
  const quienes = hembras === 1 ? '1 hembra trasladada' : `${enteroTexto(hembras)} hembras trasladadas`;
  return [`Hubo ${quienes} entre fincas en el período; lea la natalidad por finca junto con la de la empresa.`];
}

/** Los avisos que hacen leer bien los promedios: período, atípicos, traslados y la nota de 12 meses. */
function avisosDeIndicadores(datos: IndicadoresReproductivos): string[] {
  const { topes } = datos;
  return [
    ...avisosDeAlcance(datos.soloFincasAsignadas),
    ...(datos.notaDeNatalidad ? [datos.notaDeNatalidad] : []),
    'La existencia al cierre por categoría está en «Existencias de ganado a una fecha».',
    'Los promedios son de los eventos del período (partos, concepciones y diagnósticos de esas fechas).',
    `No entran al promedio los intervalos de más de ${enteroTexto(topes.diasMaximosDeIntervalo)} días ni los días abiertos de más de ${enteroTexto(topes.diasMaximosAbiertos)}; se cuentan aparte.`,
    ...avisoDeTrasladadas(datos.hembrasTrasladadas),
  ];
}

/** «Indicadores reproductivos» (§13): natalidad, intervalo, días abiertos, servicios, abortos y edad al primer parto. */
export function vistaDeIndicadores(datos: IndicadoresReproductivos): VistaDeReporte {
  return {
    avisos: avisosDeIndicadores(datos),
    cifras: [],
    secciones: conFilas(datos.porEspecie.map(seccionDeLaEspecie(datos.topes))),
  };
}
