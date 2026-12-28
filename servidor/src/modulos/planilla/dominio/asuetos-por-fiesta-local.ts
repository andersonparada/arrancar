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

/** Un asueto que concede la empresa: de una localidad o de todas; inactivo, deja de valer desde `inactivoDesde`. */
export interface AsuetoConcedido extends FiestaParaAsuetos {
  localidadId: string | null;
  inactivoDesde?: string | null;
}

export interface DatosDeLaPersonaParaAsuetos {
  localidadId: string | null;
  /** Las activas; aquí se toman las de su localidad. */
  fiestas: readonly (FiestaParaAsuetos & { localidadId: string })[];
  deLaEmpresa: readonly AsuetoConcedido[];
  periodo: Periodo;
  esMadre?: boolean;
}

/** Los de la empresa en su localidad. No se reemplazan entre sí: la fecha única no quita el anual. */
function concedidos({ deLaEmpresa, localidadId, periodo }: DatosDeLaPersonaParaAsuetos): AsuetoDePlanilla[] {
  return deLaEmpresa
    .filter((asueto) => asueto.localidadId === null || asueto.localidadId === localidadId)
    .flatMap((asueto) =>
      asuetosDeFiestasLocales([asueto], periodo)
        .filter(({ fecha }) => !asueto.inactivoDesde || fecha < asueto.inactivoDesde)
        .map((dado) => ({ ...dado, concedido: true })),
    );
}

/**
 * Un solo asueto por fecha, que se paga una vez: entero si alguno lo es. Manda el que es de todos (así no se nombra el de
 * las madres a quien solo anota la asistencia) y, entre ellos, el de ley, la fiesta local y el de la empresa, en ese orden.
 */
function unoPorFecha(asuetos: readonly AsuetoDePlanilla[]): AsuetoDePlanilla[] {
  const fechas = [...new Set(asuetos.map(({ fecha }) => fecha))].sort();
  return fechas.map((fecha) => {
    const delDia = asuetos.filter((asueto) => asueto.fecha === fecha);
    const manda = delDia.find(({ aplicaA }) => aplicaA === 'todos') ?? delDia[0]!;
    return {
      ...manda,
      medioDia: delDia.every(({ medioDia }) => medioDia),
      ...(delDia.some(({ concedido }) => concedido) && { concedido: true }),
    };
  });
}

/**
 * Los asuetos que tiene una persona en el período: los de ley (los del 10 de mayo, solo si `esMadre`), la fiesta de su
 * localidad y los que concede la empresa. Es la única que lo decide: el cálculo, la bonificación, el séptimo, el panel de
 * días en descanso, las complementarias, las vacaciones y el finiquito preguntan aquí.
 */
export function asuetosDeLaPersona(
  deLey: readonly AsuetoDePlanilla[],
  datos: DatosDeLaPersonaParaAsuetos,
): AsuetoDePlanilla[] {
  const enElPeriodo = deLey.filter(
    ({ fecha, aplicaA }) =>
      fecha >= datos.periodo.desde && fecha <= datos.periodo.hasta && (aplicaA === 'todos' || datos.esMadre === true),
  );
  const fiestas = datos.fiestas.filter(({ localidadId }) => localidadId === datos.localidadId);
  const locales = asuetosDeFiestasLocales(fiestas, datos.periodo);
  return unoPorFecha([...enElPeriodo, ...locales, ...concedidos(datos)]);
}
