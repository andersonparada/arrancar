import { comoNumero } from './numeros-del-dia';
import { tarjetasDe, type DiaEnEdicion, type PersonaDelDiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';
import type { Formas } from './reglas-del-dia';
import type { FormaDePago } from '../../servicios/dias-de-cuadrilla.tipos';

/**
 * Qué partes del día se le pueden dar a alguien en una labor (§6.2), para ofrecer solo las que el servidor aceptará. Es la
 * misma cuenta de `partirElDia` del servidor, en diezmilésimas; quien decide sigue siendo él.
 */
export const DIA = 10_000;
const MEDIO = DIA / 2;

export const NOMBRES_DE_PARTE = [
  { parte: 1, texto: 'Todo el día' },
  { parte: 0.5, texto: 'Medio día' },
  { parte: 0.25, texto: 'Un rato' },
] as const;

interface Renglon {
  forma: FormaDePago;
  /** En diezmilésimas. */
  parte: number | null;
  horas: number;
}

const sumar = (lista: readonly number[]) => lista.reduce((a, b) => a + b, 0);
const enDias = (horas: number, jornada: number) => Math.min(DIA, Math.round((horas * DIA) / jornada));

/** Lo que la persona trabajó si sus labores no lo dicen: un día, medio o sus «unas horas». */
interface Vino {
  medioDia: boolean;
  unasHoras: string | null;
}

function trabajada(renglones: readonly Renglon[], jornada: number, { medioDia, unasHoras }: Vino): number {
  if (unasHoras !== null) return enDias(comoNumero(unasHoras) ?? 0, jornada);
  if (renglones.every((r) => r.forma === 'hora')) return enDias(sumar(renglones.map((r) => r.horas)), jornada);
  return medioDia ? MEDIO : DIA;
}

/** Las horas ocupan hasta la jornada; lo que queda se reparte entre por día y por tarea. */
function ocupadoPorHoras(renglones: readonly Renglon[], jornada: number): number {
  return enDias(Math.min(jornada, sumar(renglones.map((r) => (r.forma === 'hora' ? r.horas : 0)))), jornada);
}

/** Lo que recibe cada renglón de una forma: lo elegido o, sin elegir, partes iguales de lo que quede. */
function repartir(partes: readonly (number | null)[], total: number): number[] {
  const libres = partes.filter((p) => p === null).length;
  const queda = Math.max(0, total - sumar(partes.map((p) => p ?? 0)));
  const cada = Math.floor(queda / (libres || 1));
  const ultima = partes.lastIndexOf(null);
  return partes.map((p, i) => p ?? (i === ultima ? queda - cada * (libres - 1) : cada));
}

/**
 * Lo que reciben, de lo que dejan las horas, los renglones por día y después los de tarea: la misma cuenta de
 * `partirElDia` del servidor. Nulo: sin parte elegida.
 */
export function repartoDelResto(dias: readonly (number | null)[], tareas: readonly (number | null)[], queda: number) {
  const paraDias = tareas.length ? Math.floor(Math.min(MEDIO, queda) / MEDIO) * MEDIO : queda;
  const deDias = repartir(dias, paraDias);
  return [...deDias, ...repartir(tareas, queda - sumar(deDias))];
}

function seAcepta(renglones: readonly Renglon[], jornada: number, vino: Vino): boolean {
  const total = trabajada(renglones, jornada, vino);
  const porHoras = ocupadoPorHoras(renglones, jornada);
  const elegidas = (forma: FormaDePago) => renglones.filter((r) => r.forma === forma).map((r) => r.parte);
  const partes = repartoDelResto(elegidas('dia'), elegidas('destajo'), total - porHoras);
  return partes.every((p) => p > 0) && porHoras + sumar(partes) <= total;
}

/** Las tarjetas de la persona que ocupan parte del día (las que «se suman al día», no). */
export const queOcupanDia = (dia: DiaEnEdicion, ref: string, formas: Formas): TarjetaEnEdicion[] =>
  tarjetasDe(dia, ref).filter((t) => !formas.get(t.formaDeLaborId)?.seSumaAlDia);

export interface Contexto {
  dia: DiaEnEdicion;
  persona: PersonaDelDiaEnEdicion;
  tarjeta: TarjetaEnEdicion;
  formas: Formas;
}

function renglonesCon({ dia, persona, tarjeta, formas }: Contexto, parte: number): Renglon[] {
  return queOcupanDia(dia, persona.ref, formas).map((t) => {
    const renglon = t.renglones.find((r) => r.ref === persona.ref)!;
    const elegida = t.clave === tarjeta.clave ? parte : renglon.parte;
    return {
      forma: formas.get(t.formaDeLaborId)!.forma,
      parte: elegida === null ? null : Math.round(elegida * DIA),
      horas: comoNumero(renglon.horas) ?? 0,
    };
  });
}

/**
 * Las opciones para esa persona en esa labor; vacío si no hay nada que partir: una sola labor, una por hora o una que se
 * paga aparte. «Un rato» solo en las de tarea: en las de día depende de los precios, que aquí no se conocen.
 */
export function partesPosibles(contexto: Contexto): (typeof NOMBRES_DE_PARTE)[number][] {
  const { dia, persona, tarjeta, formas } = contexto;
  const forma = formas.get(tarjeta.formaDeLaborId);
  const suyas = queOcupanDia(dia, persona.ref, formas);
  if (!forma || forma.seSumaAlDia || forma.forma === 'hora' || suyas.length < 2) return [];
  if (!suyas.some((t) => t.clave === tarjeta.clave)) return [];
  return NOMBRES_DE_PARTE.filter(
    ({ parte }) =>
      (parte !== 0.25 || forma.forma === 'destajo') &&
      seAcepta(renglonesCon(contexto, parte), persona.horasDeJornada, persona),
  );
}
