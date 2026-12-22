import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  PeriodoDeReporte,
} from '../../servicios/reportes-de-planilla.api';

const dosCifras = (n: number): string => String(n).padStart(2, '0');

/** `AAAA-MM-DD` con los números de la fecha local (no la de UTC, que de noche ya es el día siguiente). */
export const aFechaIso = (fecha: Date): string =>
  `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;

/** Lo mismo que hace el servidor sin fechas: del 1 de enero de este año a hoy. */
export const periodoPorOmision = (hoy: Date): PeriodoDeReporte => ({
  desde: `${hoy.getFullYear()}-01-01`,
  hasta: aFechaIso(hoy),
});

export interface AtajoDePeriodo {
  clave: string;
  texto: string;
  periodo: PeriodoDeReporte;
}

/** Los períodos que más se piden, para no escribir fechas: el mes y el año de hoy, y los anteriores. */
export function atajosDePeriodo(hoy: Date): AtajoDePeriodo[] {
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth();
  const mesPasado = { desde: new Date(anio, mes - 1, 1), hasta: new Date(anio, mes, 0) };
  return [
    {
      clave: 'este-mes',
      texto: 'Este mes',
      periodo: { desde: aFechaIso(new Date(anio, mes, 1)), hasta: aFechaIso(hoy) },
    },
    {
      clave: 'mes-pasado',
      texto: 'Mes pasado',
      periodo: { desde: aFechaIso(mesPasado.desde), hasta: aFechaIso(mesPasado.hasta) },
    },
    { clave: 'este-anio', texto: 'Este año', periodo: periodoPorOmision(hoy) },
    { clave: 'anio-pasado', texto: 'Año pasado', periodo: { desde: `${anio - 1}-01-01`, hasta: `${anio - 1}-12-31` } },
  ];
}

/** Lo que el formulario puede revisar solo: que estén las dos fechas y que no vayan al revés. El máximo lo dice el servidor. */
export function errorDelPeriodo(periodo: PeriodoDeReporte): string | null {
  if (!periodo.desde || !periodo.hasta) return 'Escriba las dos fechas del período: desde y hasta.';
  if (periodo.desde > periodo.hasta) return 'La fecha «Desde» no puede ser posterior a «Hasta»: cambie una de las dos.';
  return null;
}

/** La columna que no trae ningún dato en ninguna fila (para ocultarla y ver mejor un reporte ancho como el libro). */
const estaVacia = (celda: CeldaDeReporte | undefined): boolean => celda === null || celda === undefined || celda === '';

/** Las columnas con al menos un dato; la primera siempre se queda, porque es quien identifica la fila. */
export function columnasConDatos(columnas: ColumnaDeReporte[], filas: FilaDeReporte[]): ColumnaDeReporte[] {
  return columnas.filter((columna, indice) => indice === 0 || filas.some((fila) => !estaVacia(fila[columna.clave])));
}

/** Cuántas columnas se ocultarían: para decirlo en el botón y no ofrecerlo cuando no cambia nada. */
export const cuantasColumnasVacias = (columnas: ColumnaDeReporte[], filas: FilaDeReporte[]): number =>
  columnas.length - columnasConDatos(columnas, filas).length;

/** Lo que dice el servidor con códigos, en palabras de quien lee el reporte. */
const NATURALEZAS: Record<string, string> = {
  obligacion: 'Obligación (se provisiona)',
  posible: 'Posible (solo se revela)',
};

const AVISOS: Record<string, string> = {
  empresa_no_inscrita: 'Empresa sin inscribir en el IGSS',
  trabajador_sin_igss: 'Trabajador sin IGSS',
  provision_de_cuotas_omitidas: 'Provisión de cuotas omitidas',
  salario_bajo_el_minimo: 'Salario bajo el mínimo',
  relacion_terminada_sin_finiquito: 'Relación terminada sin finiquito',
  finiquito_sin_pagar: 'Finiquito sin pagar',
  indemnizacion_fuera_del_sistema: 'Indemnización fuera del sistema',
  terminacion_antes_del_plazo: 'Terminación antes del plazo',
  prestacion_post_mortem_fuera_del_sistema: 'Prestación post mortem fuera del sistema',
  salario_retirado_sin_entregar: 'Salario retirado sin entregar',
  dias_pagados_sin_dpi: 'Días pagados sin DPI',
  altas_sin_documento: 'Altas sin documento',
  bonificacion_de_productividad_documentada: 'Bonificación de productividad documentada',
  posible_contrato_indefinido: 'Posible contrato indefinido',
  antiguedad_por_revisar: 'Antigüedad por revisar',
  contrato_verbal_no_permitido: 'Contrato verbal no permitido',
  terminacion_con_posible_inamovilidad: 'Terminación con posible inamovilidad',
  saldo_de_deuda_sin_cubrir: 'Saldo de deuda sin cubrir',
  isr_sin_descontar_en_la_liquidacion: 'ISR sin descontar en la liquidación',
  prestaciones_excluidas: 'Prestaciones excluidas del finiquito',
  periodo_anterior_sin_historial: 'Período anterior sin historial',
  relacion_vencida: 'Relación vencida',
  relacion_sin_actividad: 'Relación sin actividad',
};

const DICCIONARIOS: Record<string, Record<string, string>> = { naturaleza: NATURALEZAS, aviso: AVISOS };

const ESTILO_DE_CODIGO = /^[a-z][a-z0-9]*(_[a-z0-9]+)+$/;

/** Un código sin traducción (`dias_pagados`) se lee con espacios y mayúscula inicial; lo demás sale como llegó. */
function legible(texto: string): string {
  if (!ESTILO_DE_CODIGO.test(texto)) return texto;
  const palabras = texto.replaceAll('_', ' ');
  return palabras.charAt(0).toUpperCase() + palabras.slice(1);
}

/** El texto de una celda de texto: el aviso o la naturaleza traducidos; el aviso puede traer varios, separados por coma. */
export function textoDeCeldaDeTexto(clave: string, valor: string): string {
  const diccionario = DICCIONARIOS[clave];
  if (!diccionario) return valor;
  return valor
    .split(', ')
    .map((codigo) => diccionario[codigo] ?? legible(codigo))
    .join(', ');
}

/** Los números y el dinero se alinean a la derecha; el resto, a la izquierda. */
export const alineaALaDerecha = (columna: ColumnaDeReporte): boolean =>
  columna.tipo === 'dinero' || columna.tipo === 'entero';

/** El nombre que lee un lector de pantalla al llegar a la tabla: el título y cuántas filas trae. */
export const nombreDeLaTabla = (titulo: string, filas: number): string =>
  `${titulo}: ${filas} ${filas === 1 ? 'fila' : 'filas'}`;
