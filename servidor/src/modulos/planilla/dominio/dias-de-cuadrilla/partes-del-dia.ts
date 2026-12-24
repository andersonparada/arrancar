import { diaInvalido } from './errores-de-dia.js';

/** Las partes del día van en diezmilésimas: un día entero son 10,000. */
export const DIA_ENTERO = 10_000;
export const MEDIO = DIA_ENTERO / 2;

/** Lo que las partes necesitan de un renglón de la persona, en el orden de sus tarjetas. */
export interface RenglonPorPartir {
  forma: 'dia' | 'hora' | 'destajo';
  seSumaAlDia: boolean;
  /** La que mandó la pantalla, en diezmilésimas. */
  parte: number | null;
  /** Centésimas de hora; solo en las labores por hora. */
  horas: number | null;
}

export interface JornadaDeLaPersona {
  /** Para decir a quién revisar. */
  nombre: string;
  /** Centésimas de hora de su jornada ordinaria. */
  jornada: number;
  medioDia: boolean;
  /** «Vino unas horas», en centésimas. */
  horas: number | null;
}

export interface PartesDeLaPersona {
  trabajada: number;
  /** Una por renglón, en su orden. */
  partes: number[];
  /** Horas ordinarias y extra de cada renglón por hora (cero en los demás). */
  ordinarias: number[];
  extras: number[];
}

const sumar = (lista: readonly number[]) => lista.reduce((a, b) => a + b, 0);
const enDias = (horas: number, jornada: number) => Math.min(DIA_ENTERO, Math.round((horas * DIA_ENTERO) / jornada));

function trabajadaDe(renglones: readonly RenglonPorPartir[], datos: JornadaDeLaPersona): number {
  if (datos.horas !== null) return enDias(datos.horas, datos.jornada);
  // Lo que se suma al día no ocupa parte: tampoco decide cuánto trabajó.
  const ocupan = renglones.filter((r) => !r.seSumaAlDia);
  const soloHoras = ocupan.length > 0 && ocupan.every(({ forma }) => forma === 'hora');
  if (soloHoras) return enDias(sumar(ocupan.map((r) => r.horas ?? 0)), datos.jornada);
  return datos.medioDia ? MEDIO : DIA_ENTERO;
}

/** Hasta la jornada son ordinarias; lo que pasa de ella, extra. */
export function separarHoras(renglones: readonly Pick<RenglonPorPartir, 'forma' | 'horas'>[], jornada: number) {
  let libres = jornada;
  const ordinarias = renglones.map((renglon) => {
    const horas = renglon.forma === 'hora' ? (renglon.horas ?? 0) : 0;
    const ordinaria = Math.min(horas, libres);
    libres -= ordinaria;
    return ordinaria;
  });
  const extras = renglones.map((r, i) => (r.forma === 'hora' ? (r.horas ?? 0) - ordinarias[i]! : 0));
  return { ordinarias, extras };
}

/** Partes iguales a cuatro decimales; la última recibe el resto para que la suma sea exacta. */
function enPartesIguales(total: number, cuantas: number): number[] {
  const cada = Math.floor(total / cuantas);
  return Array.from({ length: cuantas }, (_, i) => (i === cuantas - 1 ? total - cada * (cuantas - 1) : cada));
}

/** Da a los renglones elegidos su parte escrita, o reparte entre los que no la traen lo que queda de `total`. */
function asignar(
  partes: number[],
  renglones: readonly RenglonPorPartir[],
  { cuales, total }: { cuales: number[]; total: number },
): void {
  const sinParte = cuales.filter((i) => renglones[i]!.parte === null);
  const escritas = sumar(cuales.map((i) => renglones[i]!.parte ?? 0));
  const reparto = sinParte.length ? enPartesIguales(Math.max(0, total - escritas), sinParte.length) : [];
  for (const i of cuales) partes[i] = renglones[i]!.parte ?? reparto[sinParte.indexOf(i)]!;
}

/** Cuánto les toca en total a las tarjetas por día: todo lo que queda, o medios días si además hay tareas. */
function paraLosDias(queda: number, hayTareas: boolean): number {
  return hayTareas ? Math.floor(Math.min(MEDIO, queda) / MEDIO) * MEDIO : queda;
}

/**
 * Cómo se parte el día de una persona entre sus tarjetas (§6.2): primero las horas, luego el pago por día y lo que quede
 * a destajo; lo que se suma al día no ocupa parte.
 * @throws DiaNoSePuedeGuardar si las tarjetas piden más de lo que trabajó.
 */
export function partirElDia(renglones: readonly RenglonPorPartir[], datos: JornadaDeLaPersona): PartesDeLaPersona {
  const trabajada = trabajadaDe(renglones, datos);
  const { ordinarias, extras } = separarHoras(renglones, datos.jornada);
  const partes = renglones.map((r, i) => (r.forma === 'hora' ? enDias(ordinarias[i]!, datos.jornada) : 0));
  const indices = (forma: 'dia' | 'destajo') =>
    renglones.flatMap((r, i) => (r.forma === forma && !r.seSumaAlDia ? [i] : []));
  const [dias, tareas] = [indices('dia'), indices('destajo')];
  if (dias.length) {
    asignar(partes, renglones, { cuales: dias, total: paraLosDias(trabajada - sumar(partes), tareas.length > 0) });
  }
  if (tareas.length) asignar(partes, renglones, { cuales: tareas, total: trabajada - sumar(partes) });
  const sinLugar = [...dias, ...tareas].some((i) => partes[i] === 0);
  if (sinLugar || sumar(partes) > trabajada) {
    throw diaInvalido(
      `Las labores anotadas de ${datos.nombre} piden más de lo que trabajó ese día. Quítelo de una de ellas y avise a la oficina para que la anote.`,
    );
  }
  return { trabajada, partes, ordinarias, extras };
}
