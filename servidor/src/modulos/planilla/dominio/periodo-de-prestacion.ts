/**
 * El período del aguinaldo o del Bono 14 que paga una novedad de monto cuando no se dice cuál
 * (`docs/modulos/diseno-planilla.md` §26.7 punto 2 b). Las fechas de pago las fija la ley (Decreto 76-78, art. 2; Decreto
 * 42-92, art. 3) y el período del aguinaldo, la práctica, así que la regla no es configurable; lo que sí se puede cambiar es el período escrito en cada novedad.
 */
export type PrestacionAnual = 'aguinaldo' | 'bono_14';

/** El mes en que empieza el período de cada prestación: diciembre y julio. */
const MES_DE_INICIO: Record<PrestacionAnual, number> = { aguinaldo: 12, bono_14: 7 };

const primeroDe = (prestacion: PrestacionAnual, anio: number): string =>
  `${String(anio).padStart(4, '0')}-${String(MES_DE_INICIO[prestacion]).padStart(2, '0')}-01`;

/** ¿La naturaleza del concepto es una de las dos prestaciones anuales? */
export function esPrestacionAnual(naturaleza: string | undefined): naturaleza is PrestacionAnual {
  return naturaleza === 'aguinaldo' || naturaleza === 'bono_14';
}

/**
 * El primer día del período que se propone para una novedad de la fecha dada:
 * - Aguinaldo: en diciembre, el que cerró el 30 de noviembre; en enero, el segundo 50 % del período ya cerrado (el que
 *   empezó dos años antes); de febrero a noviembre, el que corre (un anticipo).
 * - Bono 14: en julio, el que cerró el 30 de junio; de agosto a diciembre, el que corre; de enero a junio, el que corre
 *   (un anticipo).
 */
export function periodoPropuestoDeLaPrestacion(prestacion: PrestacionAnual, fecha: string): string {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  if (prestacion === 'aguinaldo') return primeroDe(prestacion, mes === 1 ? anio - 2 : anio - 1);
  return primeroDe(prestacion, mes >= 8 ? anio : anio - 1);
}

/** El primer día del período más reciente que ya empezó en la fecha (el que corre ese día). */
function periodoEnCurso(prestacion: PrestacionAnual, fecha: string): string {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  return primeroDe(prestacion, mes >= MES_DE_INICIO[prestacion] ? anio : anio - 1);
}

/** El último día del período que empieza en `inicio`. */
function finDelPeriodo(inicio: string): string {
  const anio = Number(inicio.slice(0, 4));
  const mes = Number(inicio.slice(5, 7));
  const ultimo = new Date(Date.UTC(anio + 1, mes - 1, 0)).getUTCDate();
  return `${String(anio + 1).padStart(4, '0')}-${String(mes - 1).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
}

/** Hasta qué día manda la ley pagar el período que cierra en `fin`: el aguinaldo, el 31 de enero; el Bono 14, el 15 de julio. */
function plazoDeLaLey(prestacion: PrestacionAnual, fin: string): string {
  const anio = Number(fin.slice(0, 4));
  return prestacion === 'aguinaldo' ? `${anio + 1}-01-31` : `${anio}-07-15`;
}

export type CodigoDeAvisoDelPeriodo =
  'anticipo_de_prestacion' | 'pago_tardio_de_prestacion' | 'periodo_de_prestacion_antiguo';

export interface AvisoDelPeriodo {
  codigo: CodigoDeAvisoDelPeriodo;
  texto: string;
}

const TEXTOS: Record<CodigoDeAvisoDelPeriodo, string> = {
  anticipo_de_prestacion:
    'Es un anticipo: el período todavía no termina. Al liquidar a la persona se descuenta de lo que le corresponda de ese período.',
  pago_tardio_de_prestacion:
    'El plazo que fija la ley para este período ya pasó (Decreto 76-78, art. 2; Decreto 42-92, art. 3): revise si hay que pagarlo con mora.',
  periodo_de_prestacion_antiguo:
    'Es un período más viejo que el inmediato anterior: confirme que sea el que se quiere pagar.',
};

/**
 * Lo que se agrega al anticipo cuando la planilla termina antes del cierre del período: la provisión que se carga es la de
 * antes (PL-20b, confirmación del contador).
 */
const PAGO_ANTES_DEL_CIERRE: Record<PrestacionAnual, string> = {
  aguinaldo: 'Si es el aguinaldo de diciembre, páguelo en la planilla que termine el 30 de noviembre o después.',
  bono_14: 'Si es el Bono 14 de julio, páguelo en la planilla que termine el 30 de junio o después.',
};

const textoDe = (
  codigo: CodigoDeAvisoDelPeriodo,
  { prestacion, fin, finDeLaPlanilla }: { prestacion: PrestacionAnual; fin: string; finDeLaPlanilla?: string },
): string =>
  codigo !== 'anticipo_de_prestacion' || finDeLaPlanilla === undefined || finDeLaPlanilla >= fin
    ? TEXTOS[codigo]
    : `${TEXTOS[codigo]} Esta planilla termina antes del cierre del período: el pago irá al gasto y no a la provisión. ${PAGO_ANTES_DEL_CIERRE[prestacion]}`;

/**
 * Los avisos de un pago (§26.7 punto 2 b): de anticipo, tardío o de un período más viejo que el inmediato anterior. Es la
 * misma regla de la ventana de captura del cliente; no bloquean.
 */
export function avisosDelPeriodo(datos: {
  prestacion: PrestacionAnual;
  fecha: string;
  periodo: string;
  /** La fecha de devengo de la planilla, solo si la contabilidad lleva la provisión. */
  finDeLaPlanilla?: string;
}): AvisoDelPeriodo[] {
  const { prestacion, fecha, periodo } = datos;
  const fin = finDelPeriodo(periodo);
  const codigos: CodigoDeAvisoDelPeriodo[] = [];
  if (fecha <= fin) codigos.push('anticipo_de_prestacion');
  if (fecha > fin && fecha > plazoDeLaLey(prestacion, fin)) codigos.push('pago_tardio_de_prestacion');
  const inmediatoAnterior = primeroDe(prestacion, Number(periodoEnCurso(prestacion, fecha).slice(0, 4)) - 1);
  if (periodo < inmediatoAnterior) codigos.push('periodo_de_prestacion_antiguo');
  return codigos.map((codigo) => ({ codigo, texto: textoDe(codigo, { ...datos, fin }) }));
}
