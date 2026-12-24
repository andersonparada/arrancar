import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { DIA, NOMBRES_DE_PARTE, repartoDelResto } from './partes-del-dia';

/** Un renglón guardado que ocupa parte del día y no va por hora, en diezmilésimas. */
interface Guardado {
  tarjeta: number;
  esTarea: boolean;
  parte: number;
}

const enDiezmilesimas = (texto: string) => Math.round(Number(texto) * DIA);
const OFRECIDAS = new Set<number>(NOMBRES_DE_PARTE.map(({ parte }) => parte * DIA));

/** ¿Con solo esas elegidas, el reparto automático da lo que está guardado? */
function reproduce(suyos: readonly Guardado[], elegidas: readonly Guardado[], queda: number): boolean {
  const dias = suyos.filter((r) => !r.esTarea);
  const tareas = suyos.filter((r) => r.esTarea);
  const escrita = (r: Guardado) => (elegidas.includes(r) ? r.parte : null);
  const partes = repartoDelResto(dias.map(escrita), tareas.map(escrita), queda);
  return [...dias, ...tareas].every((r, i) => r.parte === partes[i]);
}

/** De menos a más elementos. */
const subconjuntos = <T>(lista: readonly T[]): T[][] =>
  lista
    .reduce<T[][]>((todos, x) => [...todos, ...todos.map((s) => [...s, x])], [[]])
    .sort((a, b) => a.length - b.length);

function deLaPersona(tarjetas: readonly api.TarjetaGuardada[], { trabajadorId, parte }: api.PersonaGuardada) {
  const renglones = tarjetas.flatMap((t, tarjeta) =>
    t.renglones
      .filter((r) => r.persona === trabajadorId)
      .map((r) => ({
        tarjeta,
        porHora: r.horas !== null,
        esTarea: t.modoDeCantidad !== null,
        parte: enDiezmilesimas(r.parte),
      })),
  );
  const porHoras = renglones.reduce((suma, r) => suma + (r.porHora ? r.parte : 0), 0);
  const suyos = renglones.filter((r) => !r.porHora && r.parte > 0);
  return { suyos, queda: enDiezmilesimas(parte) - porHoras };
}

/**
 * El servidor guarda la parte de cada renglón sin decir quién la puso. Se toman por elegidas a mano las menos posibles con
 * las que su reparto da lo guardado; las demás quedan nulas, para que las vuelva a repartir si algo cambia.
 *
 * @returns la parte elegida de esa persona en la tarjeta de esa posición (nula: la reparte el servidor).
 */
export function partesElegidas(dia: api.DiaGuardado, tarjetas: readonly api.TarjetaGuardada[]) {
  const elegidas = new Map<string, number>();
  for (const persona of dia.personas) {
    const { suyos, queda } = deLaPersona(tarjetas, persona);
    const posibles = suyos.filter((r) => OFRECIDAS.has(r.parte));
    const aMano = subconjuntos(posibles).find((s) => reproduce(suyos, s, queda)) ?? suyos;
    for (const r of aMano) elegidas.set(`${r.tarjeta} ${persona.trabajadorId}`, r.parte / DIA);
  }
  return (tarjeta: number, ref: string): number | null => elegidas.get(`${tarjeta} ${ref}`) ?? null;
}
