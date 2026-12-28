import type { Feriado } from '../../core/calendario/dominio/feriado.js';
import type { AplicaAsueto, AsuetoLaboral } from './cifras.js';

/** Un asueto del Código de Trabajo (art. 127) que Planilla paga: el que calcula el core o el que una ley agregó. */
export interface AsuetoDePlanilla {
  /** `AAAA-MM-DD`. */
  fecha: string;
  nombre: string;
  /** Rige desde el mediodía (24 y 31 de diciembre). */
  medioDia: boolean;
  /** A quiénes alcanza: el 10 de mayo es solo de las madres trabajadoras. */
  aplicaA: AplicaAsueto;
  origen: 'ley' | 'asueto_laboral' | 'fiesta_local';
  /** La empresa lo concedió ese día: acredita la semana aunque no se haya trabajado. */
  concedido?: boolean;
}

/** El 10 de mayo (Día de la Madre): asueto solo de las madres, sin traslado. Una ley que lo cambie se carga como fila. */
const DIA_DE_LA_MADRE = '05-10';

const mesYDia = (fecha: string): string => fecha.slice(5);

/** Entre dos filas, la de la fecha más reciente y, a igual fecha, la de versión mayor. */
function masReciente(a: AsuetoLaboral, b: AsuetoLaboral): AsuetoLaboral {
  if (a.fecha !== b.fecha) return a.fecha > b.fecha ? a : b;
  return a.version > b.version ? a : b;
}

function ultimaDe(filas: readonly AsuetoLaboral[]): AsuetoLaboral | null {
  return filas.reduce<AsuetoLaboral | null>((mejor, fila) => (mejor ? masReciente(mejor, fila) : fila), null);
}

/**
 * Lo que una ley dispuso sobre un asueto calculado: la fila que manda sobre él. Los fijos (1 de enero, 1 de mayo…) se
 * repiten cada año, así que un `quita` rige «desde esa fecha» en adelante; los de Semana Santa cambian de día cada año y
 * solo los alcanza una fila de su misma fecha.
 */
function disposicionSobre(calculado: Feriado, filas: readonly AsuetoLaboral[]): AsuetoLaboral | null {
  const alcanzan = filas.filter((fila) =>
    calculado.origen === 'fijo'
      ? mesYDia(fila.fecha) === mesYDia(calculado.fecha) && fila.fecha <= calculado.fecha
      : fila.fecha === calculado.fecha,
  );
  return ultimaDe(alcanzan);
}

function deLey(feriado: Feriado): AsuetoDePlanilla {
  const aplicaA = mesYDia(feriado.fecha) === DIA_DE_LA_MADRE ? 'madres' : 'todos';
  return { fecha: feriado.fecha, nombre: feriado.nombre, medioDia: feriado.medioDia, aplicaA, origen: 'ley' };
}

/** Lo que Planilla agrega al calendario del core: el 10 de mayo, que el core no trae porque no es de todos. */
function propiosDePlanilla(anio: number): Feriado[] {
  return [{ fecha: `${anio}-${DIA_DE_LA_MADRE}`, nombre: 'Día de la Madre', origen: 'fijo', medioDia: false }];
}

function deLaLey(fila: AsuetoLaboral): AsuetoDePlanilla {
  return {
    fecha: fila.fecha,
    nombre: fila.nombre,
    medioDia: fila.medioDia,
    aplicaA: fila.aplicaA,
    origen: 'asueto_laboral',
  };
}

function aplicarDisposicion(calculado: Feriado, filas: readonly AsuetoLaboral[]): AsuetoDePlanilla | null {
  const disposicion = disposicionSobre(calculado, filas);
  if (disposicion?.efecto === 'quita') return null;
  if (disposicion?.fecha === calculado.fecha) return deLaLey(disposicion);
  return deLey(calculado);
}

/** Los `agrega` de un año en fechas que el core no calcula, con la versión mayor de cada fecha. */
function agregadosDelAnio(anio: number, calculados: readonly Feriado[], filas: readonly AsuetoLaboral[]) {
  const fechas = new Set(calculados.map((calculado) => calculado.fecha));
  const delAnio = filas.filter((fila) => fila.fecha.startsWith(`${anio}-`) && !fechas.has(fila.fecha));
  const vigentes = [...new Set(delAnio.map((fila) => fila.fecha))].map((fecha) =>
    ultimaDe(delAnio.filter((fila) => fila.fecha === fecha)),
  );
  return vigentes.filter((fila): fila is AsuetoLaboral => fila?.efecto === 'agrega').map(deLaLey);
}

/**
 * Los asuetos de un año que paga Planilla: los que calcula el core, menos los que una ley quitó, más los que una ley
 * agregó (`planilla.asuetos_laborales`). Para cada fecha vale la fila de versión mayor.
 */
export function combinarAsuetos(
  anio: number,
  calculados: readonly Feriado[],
  filas: readonly AsuetoLaboral[],
): AsuetoDePlanilla[] {
  const deLosCalculados = [...calculados, ...propiosDePlanilla(anio)]
    .map((calculado) => aplicarDisposicion(calculado, filas))
    .filter((asueto): asueto is AsuetoDePlanilla => asueto !== null);
  return [...deLosCalculados, ...agregadosDelAnio(anio, [...calculados, ...propiosDePlanilla(anio)], filas)].sort(
    (a, b) => a.fecha.localeCompare(b.fecha),
  );
}
