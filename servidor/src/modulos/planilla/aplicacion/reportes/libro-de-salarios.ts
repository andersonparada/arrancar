import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { horasOrdinariasDelDia } from '../../dominio/reglas-de-novedad.js';
import type { Jornada } from '../../dominio/datos-de-puesto.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte, type LecturaDeReporte } from './definicion-de-reporte.js';

const DINERO_DE_INGRESOS = [
  'ordinario',
  'extraordinario',
  'septimosYAsuetos',
  'vacaciones',
  'bonificacionIncentivo',
  'otrasBonificaciones',
  'aguinaldo',
  'bono14',
  'indemnizacion',
  'total',
];
const DINERO_DE_DESCUENTOS = [
  'igssLaboral',
  'isr',
  'descuentosJudiciales',
  'anticiposYPrestamos',
  'otrosDescuentos',
  'totalDescuentos',
];

/** Las columnas del formato del libro de salarios (CT arts. 61 a y 102; AM 124-2019): persona, tiempo, ingresos, descuentos y líquido. */
const COLUMNAS = [
  columna('correlativo', 'No.', 'entero'),
  columna('trabajador', 'Nombre'),
  columna('dpi', 'DPI o CUI'),
  columna('nit', 'NIT'),
  columna('sexo', 'Sexo'),
  columna('edad', 'Edad', 'entero'),
  columna('nacionalidad', 'Nacionalidad'),
  columna('afiliacion', 'Afiliación al IGSS'),
  columna('puesto', 'Puesto'),
  columna('fechaDeIngreso', 'Fecha de ingreso', 'fecha'),
  columna('fechaDeRetiro', 'Fecha de retiro', 'fecha'),
  columna('planilla', 'Planilla'),
  columna('periodoDesde', 'Del', 'fecha'),
  columna('periodoHasta', 'Al', 'fecha'),
  columna('diasLaborados', 'Días trabajados'),
  columna('diasPagados', 'Días pagados'),
  columna('horasOrdinarias', 'Horas ordinarias'),
  columna('horasExtraordinarias', 'Horas extraordinarias'),
  columna('ordinario', 'Salario ordinario', 'dinero'),
  columna('extraordinario', 'Salario extraordinario', 'dinero'),
  columna('septimosYAsuetos', 'Séptimos y asuetos', 'dinero'),
  columna('vacaciones', 'Vacaciones', 'dinero'),
  columna('bonificacionIncentivo', 'Bonificación incentivo', 'dinero'),
  columna('otrasBonificaciones', 'Otras bonificaciones y comisiones', 'dinero'),
  columna('aguinaldo', 'Aguinaldo', 'dinero'),
  columna('bono14', 'Bono 14', 'dinero'),
  columna('indemnizacion', 'Indemnización y otras prestaciones', 'dinero'),
  columna('total', 'Total de ingresos', 'dinero'),
  columna('igssLaboral', 'Cuota laboral del IGSS', 'dinero'),
  columna('isr', 'ISR', 'dinero'),
  columna('descuentosJudiciales', 'Descuentos judiciales', 'dinero'),
  columna('anticiposYPrestamos', 'Anticipos y préstamos', 'dinero'),
  columna('otrosDescuentos', 'Otros descuentos', 'dinero'),
  columna('totalDescuentos', 'Total de descuentos', 'dinero'),
  columna('reintegro', 'Reintegro de descuentos (no es salario)', 'dinero'),
  columna('liquido', 'Líquido a recibir', 'dinero'),
  columna('firma', 'Firma o huella'),
];

const centavos = (fila: FilaDeReporte, clave: string): number => aCentavos(String(fila[clave] ?? '0'));
const dinero = (valor: number): string => deCentavos(valor);

/** Horas ordinarias de lo trabajado: los días trabajados por las horas de su jornada; sin horas medibles en el destajo. */
function horasOrdinarias(fila: FilaDeReporte): string | null {
  if (fila['tipoDePago'] === 'destajo') return null;
  const horasDelDia = horasOrdinariasDelDia(
    fila['jornada'] as Jornada,
    (fila['horasSemanales'] as string | null) ?? null,
  );
  return deCentavos(Math.round((centavos(fila, 'diasLaborados') * horasDelDia) / 100));
}

/**
 * Lo devengado como salario: el reintegro de un descuento se paga en el recibo, pero no es salario ni ingreso (decisión 8 de
 * §37.15) y va en su propia columna.
 */
const salarial = (fila: FilaDeReporte): number => centavos(fila, 'devengado') - centavos(fila, 'reintegro');

/** Lo que el formato agrupa: lo que el recibo devengó o descontó de más sobre lo nombrado va a «otras» y «otros». */
function agrupados(fila: FilaDeReporte): FilaDeReporte {
  const nombrados = [
    'ordinario',
    'extraordinario',
    'septimosYAsuetos',
    'vacaciones',
    'bonificacionIncentivo',
    'aguinaldo',
    'bono14',
    'indemnizacion',
  ];
  const descontados = ['igssLaboral', 'isr', 'descuentosJudiciales', 'anticiposYPrestamos'];
  const suma = (claves: string[]) => claves.reduce((total, clave) => total + centavos(fila, clave), 0);
  return {
    otrasBonificaciones: dinero(salarial(fila) - suma(nombrados)),
    otrosDescuentos: dinero(centavos(fila, 'descuentos') - suma(descontados)),
  };
}

function filaDelLibro(fila: FilaDeReporte): FilaDeReporte {
  return {
    ...fila,
    ...agrupados(fila),
    horasOrdinarias: horasOrdinarias(fila),
    horasExtraordinarias: fila['tipoDePago'] === 'destajo' ? null : dinero(centavos(fila, 'horasExtraordinarias')),
    total: fila['devengado'] === null ? null : dinero(salarial(fila)),
    totalDescuentos: fila['descuentos'] ?? null,
    liquido: fila['neto'] ?? null,
    firma: '',
  };
}

const FALTAS = [
  ['dpi', 'DPI'],
  ['nit', 'NIT'],
  ['edad', 'fecha de nacimiento (edad)'],
  ['afiliacion', 'número de afiliación al IGSS'],
] as const;

/** Un aviso, sin bloquear, de los datos de las personas que el libro no pudo llenar. */
function notaDeDatosFaltantes(filas: FilaDeReporte[]): string[] {
  const faltan = FALTAS.filter(([clave]) => filas.some((fila) => fila[clave] === null || fila[clave] === undefined));
  if (faltan.length === 0) return [];
  return [`Hay filas sin ${faltan.map(([, nombre]) => nombre).join(', ')}: complételos en la ficha del trabajador.`];
}

/** Las filas del libro con las horas, las columnas agrupadas y la firma; y un aviso si faltan datos de las personas. */
export function completarElLibro(filas: FilaDeReporte[]): LecturaDeReporte {
  const completas = filas.map(filaDelLibro);
  return { filas: completas, notas: notaDeDatosFaltantes(completas) };
}

/** Equivalente al libro de salarios del MINTRAB (AM 124-2019): una fila por trabajador y período pagado. */
export const libroDeSalarios: DefinicionDeReporte = {
  clave: 'libro-de-salarios',
  titulo: 'Libro de salarios (equivalente)',
  conMontos: true,
  columnas: COLUMNAS,
  permisoParaExportar: 'planilla.trabajadores.ver',
  sumar: [...DINERO_DE_INGRESOS, ...DINERO_DE_DESCUENTOS, 'reintegro', 'liquido'],
  notas: [
    NOTA_DE_ALCANCE,
    'Equivalente para control interno; no sustituye el libro autorizado por el MINTRAB cuando la empresa ocupa 10 o más trabajadores permanentes (CT art. 102).',
    'El reintegro de descuentos devuelve lo descontado de más y no es salario: el líquido es el total de ingresos menos el total de descuentos más el reintegro.',
    'La bonificación incentivo va siempre aparte del salario. Los descuentos judiciales reúnen los embargos. «Días trabajados» son los días laborados y «Días pagados» los que el recibo pagó (con séptimos, asuetos y vacaciones). Las horas se calculan con los días trabajados y la jornada de la condición y no se llenan en el destajo.',
  ],
  leer: async (fuentes, _operador, filtro) => completarElLibro(await fuentes.consultas.libroDeSalarios(filtro)),
};
