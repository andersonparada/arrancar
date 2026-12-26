import { completarElDiaCorto } from './dia-corto.js';
import { comoDiaEntero, completarLasHoras, esHorarioNormal } from './horario-normal.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import { esperaUnDato, parteSinLabor, precioQueFalta } from './pendientes-del-dia.js';
import {
  conJornal,
  conSueldo,
  type PersonaDelDia,
  type PersonaPartida,
  type RenglonDeLaPersona,
} from './persona-del-dia.js';

export interface ConceptosDelDia {
  horasExtra: string;
}

export interface NovedadDelPlan {
  clase: 'dias' | 'horas' | 'horas_ordinarias' | 'unidades';
  conceptoId: string;
  /** Centésimas, salvo en `dias`, que va en diezmilésimas de día. */
  cantidad: number;
  precio: string | null;
  /** Diezmilésimas de día. */
  parteDelDia: number | null;
  parteGarantizada: number | null;
  /** El renglón del que nace (su posición en la persona), o nulo si nace de la asistencia. */
  renglon: number | null;
}

export interface NovedadesDeLaPersona {
  novedades: NovedadDelPlan[];
  /** Por renglón, la posición de la novedad que lo paga (la de las horas ordinarias en una labor por hora). */
  pagaA: (number | null)[];
}

const nueva = (datos: Pick<NovedadDelPlan, 'clase' | 'conceptoId' | 'cantidad' | 'renglon'>): NovedadDelPlan => ({
  precio: null,
  parteDelDia: null,
  parteGarantizada: null,
  ...datos,
});

/** Al jornal de la persona (el precio lo pone el cálculo) o al precio de la finca para esa labor. */
const pagoDelDia = (persona: PersonaDelDia, { deLaForma, precio }: RenglonDeLaPersona) =>
  deLaForma.usaJornalDeLaPersona
    ? { conceptoId: persona.conceptoDelJornal, precio: null }
    : { conceptoId: deLaForma.conceptoId, precio: precio?.precio ?? null };

/** Las tarjetas por día del mismo precio se pagan con una sola novedad, con la suma. */
function deLosDias(
  { persona, partes }: PersonaPartida,
  plan: NovedadesDeLaPersona,
  cuales?: ReadonlySet<number>,
): void {
  if (conSueldo(persona)) return;
  const porPrecio = new Map<string, number>();
  persona.renglones.forEach((r, i) => {
    if (r.forma !== 'dia' || esperaUnDato(persona, r) || cuales?.has(i) === false) return;
    const { conceptoId, precio } = pagoDelDia(persona, r);
    const llave = `${conceptoId}|${precio ?? ''}`;
    let posicion = porPrecio.get(llave);
    if (posicion === undefined) {
      posicion = plan.novedades.push({ ...nueva({ clase: 'dias', conceptoId, cantidad: 0, renglon: i }), precio }) - 1;
      porPrecio.set(llave, posicion);
    }
    plan.novedades[posicion]!.cantidad += partes.partes[i]!;
    plan.pagaA[i] = posicion;
  });
}

function deLasHoras(
  { persona, partes }: PersonaPartida,
  { r, i }: { r: RenglonDeLaPersona; i: number },
  { plan, conceptos }: { plan: NovedadesDeLaPersona; conceptos: ConceptosDelDia },
): void {
  if (precioQueFalta(persona, r) !== null) return;
  const precio = r.precio?.precio ?? null;
  const ordinarias = conSueldo(persona) ? 0 : partes.ordinarias[i]!;
  if (ordinarias > 0) {
    const datos = { clase: 'horas_ordinarias' as const, conceptoId: r.deLaForma.conceptoId, renglon: i };
    const novedad = { ...nueva({ ...datos, cantidad: ordinarias }), precio, parteDelDia: partes.partes[i]! };
    plan.pagaA[i] = plan.novedades.push(novedad) - 1;
  }
  if (partes.extras[i]! > 0) {
    const datos = { clase: 'horas' as const, conceptoId: conceptos.horasExtra, renglon: i };
    const posicion = plan.novedades.push({ ...nueva({ ...datos, cantidad: partes.extras[i]! }), precio }) - 1;
    plan.pagaA[i] ??= posicion;
  }
}

/** A quien tiene sueldo, una tarea solo se le paga si se suma al día. */
function deLaTarea(
  { persona, partes }: PersonaPartida,
  { r, i }: { r: RenglonDeLaPersona; i: number },
  plan: NovedadesDeLaPersona,
): void {
  if ((conSueldo(persona) && !r.deLaForma.seSumaAlDia) || esperaUnDato(persona, r)) return;
  const datos = { clase: 'unidades' as const, conceptoId: r.deLaForma.conceptoId, renglon: i };
  const novedad = { ...nueva({ ...datos, cantidad: r.cantidad! }), parteDelDia: partes.partes[i]! };
  plan.pagaA[i] = plan.novedades.push({ ...novedad, precio: r.precio?.precio ?? null }) - 1;
}

/** Lo que ninguna tarjeta cubre, a quien tiene jornal, y las horas extra escritas aparte. */
function deLaAsistencia(partida: PersonaPartida, plan: NovedadesDeLaPersona, conceptos: ConceptosDelDia): void {
  const { persona } = partida;
  const queda = parteSinLabor(partida);
  if (queda > 0 && conJornal(persona)) {
    const conceptoId = persona.conceptoDelJornal;
    plan.novedades.push(nueva({ clase: 'dias', conceptoId, cantidad: queda, renglon: null }));
  }
  if (persona.horasExtra) {
    const datos = { clase: 'horas' as const, conceptoId: conceptos.horasExtra, renglon: null };
    plan.novedades.push(nueva({ ...datos, cantidad: persona.horasExtra }));
  }
}

const laCortoLaEmpresa = ({ persona, partes }: PersonaPartida): boolean =>
  partes.trabajada < DIA_ENTERO && persona.causa !== 'acordado' && !esHorarioNormal(persona) && !conSueldo(persona);

/** Lo que nace de cada labor elegida, sin lo que nace de la asistencia. */
function deLasLabores(
  partida: PersonaPartida,
  conceptos: ConceptosDelDia,
  cuales?: ReadonlySet<number>,
): NovedadesDeLaPersona {
  const plan: NovedadesDeLaPersona = { novedades: [], pagaA: partida.persona.renglones.map(() => null) };
  deLosDias(partida, plan, cuales);
  partida.persona.renglones.forEach((r, i) => {
    if (cuales?.has(i) === false) return;
    if (r.forma === 'hora') deLasHoras(partida, { r, i }, { plan, conceptos });
    if (r.forma === 'destajo') deLaTarea(partida, { r, i }, plan);
  });
  return plan;
}

/**
 * Las novedades de las labores que esperaban un precio (§8.4). Lo demás del día ya se pagó; si lo cortó la empresa, las
 * nuevas también garantizan el día entero.
 */
export function novedadesDeLosRenglones(
  partida: PersonaPartida,
  conceptos: ConceptosDelDia,
  cuales: ReadonlySet<number>,
): NovedadesDeLaPersona {
  const plan = deLasLabores(comoDiaEntero(partida), conceptos, cuales);
  if (laCortoLaEmpresa(partida)) for (const novedad of plan.novedades) novedad.parteGarantizada = DIA_ENTERO;
  completarLasHoras(partida, plan.novedades, cuales);
  completarElDiaCorto(partida, plan.novedades, cuales);
  return plan;
}

/**
 * Día que cortó la empresa (§6.4): si todo iba a su jornal, esa novedad sube a un día; si no, las suyas garantizan el día
 * entero y el mínimo completa lo que falte.
 */
function completarElDia(partida: PersonaPartida, plan: NovedadesDeLaPersona): void {
  if (!laCortoLaEmpresa(partida)) return;
  const { persona } = partida;
  const suJornal = plan.novedades.filter((n) => n.clase === 'dias' && n.precio === null);
  const otras = persona.renglones.some(
    (r) => !r.deLaForma.seSumaAlDia && !(r.forma === 'dia' && r.deLaForma.usaJornalDeLaPersona),
  );
  if (!otras && suJornal.length === 1) {
    suJornal[0]!.cantidad = DIA_ENTERO;
    return;
  }
  for (const novedad of plan.novedades) novedad.parteGarantizada = DIA_ENTERO;
}

/** Qué novedades nacen del día de una persona presente (§6.5). */
export function novedadesDeLaPersona(partida: PersonaPartida, conceptos: ConceptosDelDia): NovedadesDeLaPersona {
  const comoSePaga = comoDiaEntero(partida);
  const plan = deLasLabores(comoSePaga, conceptos);
  deLaAsistencia(comoSePaga, plan, conceptos);
  completarElDia(comoSePaga, plan);
  completarLasHoras(partida, plan.novedades);
  completarElDiaCorto(partida, plan.novedades);
  return plan;
}
