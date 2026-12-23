import type { AsuetoDePlanilla } from './asuetos-de-planilla.js';
import { esFechaIso } from './fecha-iso.js';
import type { Periodo } from './periodos-de-planilla.js';

/** Una fiesta local activa de la localidad de la persona (CT art. 127). */
export interface FiestaParaAsuetos {
  nombre: string;
  medioDia: boolean;
  repeticion: 'anual' | 'unica';
  mes: number | null;
  dia: number | null;
  fecha: string | null;
}

const dosDigitos = (numero: number): string => String(numero).padStart(2, '0');

const anios = ({ desde, hasta }: Periodo): number[] => {
  const primero = Number(desde.slice(0, 4));
  return Array.from({ length: Number(hasta.slice(0, 4)) - primero + 1 }, (_, i) => primero + i);
};

/** Las fechas de una fiesta dentro del período; una de fecha concreta reemplaza a la anual de ese año. */
function fechasDe(fiesta: FiestaParaAsuetos, { periodo, conFechaEnElAnio }: Contexto): string[] {
  if (fiesta.repeticion === 'unica') return fiesta.fecha === null ? [] : [fiesta.fecha];
  if (fiesta.mes === null || fiesta.dia === null) return [];
  return anios(periodo)
    .filter((anio) => !conFechaEnElAnio.has(anio))
    .map((anio) => `${anio}-${dosDigitos(fiesta.mes ?? 1)}-${dosDigitos(fiesta.dia ?? 1)}`)
    .filter(esFechaIso);
}

interface Contexto {
  periodo: Periodo;
  conFechaEnElAnio: ReadonlySet<number>;
}

/**
 * Los asuetos que las fiestas de una localidad dan dentro del período. Una fiesta anual cae cada año en su mes y día; si
 * la localidad tiene otra de fecha concreta ese año, esa la reemplaza. La fiesta de un 29 de febrero solo cuenta en los
 * años bisiestos.
 */
export function asuetosDeFiestasLocales(fiestas: readonly FiestaParaAsuetos[], periodo: Periodo): AsuetoDePlanilla[] {
  const conFechaEnElAnio = new Set(
    fiestas.filter((f) => f.repeticion === 'unica' && f.fecha !== null).map((f) => Number(f.fecha?.slice(0, 4))),
  );
  const contexto: Contexto = { periodo, conFechaEnElAnio };
  return fiestas
    .flatMap((fiesta) => fechasDe(fiesta, contexto).map((fecha) => ({ fiesta, fecha })))
    .filter(({ fecha }) => fecha >= periodo.desde && fecha <= periodo.hasta)
    .map(({ fiesta, fecha }) => ({
      fecha,
      nombre: fiesta.nombre,
      medioDia: fiesta.medioDia,
      aplicaA: 'todos' as const,
      origen: 'fiesta_local' as const,
    }));
}

/**
 * Suma las fiestas de la localidad a los asuetos de ley del período; si una fecha coincide, vale la de ley. Los asuetos
 * solo de las madres (10 de mayo) alcanzan a quien `esMadre`.
 */
export function asuetosDeLaPersona(
  deLey: readonly AsuetoDePlanilla[],
  datos: { fiestas: readonly FiestaParaAsuetos[]; periodo: Periodo; esMadre?: boolean },
): AsuetoDePlanilla[] {
  const enElPeriodo = deLey.filter(
    ({ fecha, aplicaA }) =>
      fecha >= datos.periodo.desde && fecha <= datos.periodo.hasta && (aplicaA === 'todos' || datos.esMadre === true),
  );
  const fechas = new Set(enElPeriodo.map(({ fecha }) => fecha));
  const locales = asuetosDeFiestasLocales(datos.fiestas, datos.periodo).filter(({ fecha }) => !fechas.has(fecha));
  return [...enElPeriodo, ...locales].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * Los asuetos con que se decide si un día de cuadrilla se trabajó en asueto: los de ley y los de la localidad, como en el
 * cálculo, más los que concede la empresa. Los de la empresa no se reemplazan entre sí (la fecha única no quita el anual)
 * ni ceden ante los otros: si dos coinciden en la fecha se devuelven ambos y manda el de día completo.
 */
export function asuetosDelDiaDeLaPersona(
  deLey: readonly AsuetoDePlanilla[],
  datos: {
    fiestas: readonly FiestaParaAsuetos[];
    deLaEmpresa: readonly FiestaParaAsuetos[];
    periodo: Periodo;
    esMadre?: boolean;
  },
): AsuetoDePlanilla[] {
  const propios = datos.deLaEmpresa.flatMap((asueto) => asuetosDeFiestasLocales([asueto], datos.periodo));
  return [...asuetosDeLaPersona(deLey, datos), ...propios];
}
