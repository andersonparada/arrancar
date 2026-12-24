import type { TarjetaEnEdicion } from './edicion-del-dia';
import { comoNumero, malEscrito } from './numeros-del-dia';
import type { Formas } from './reglas-del-dia';
import { enLista, enPlural } from './textos-del-dia';
import type { DiaEnEdicion } from './tipos-del-dia';

const nombreDeLabor = (formas: Formas, { formaDeLaborId }: TarjetaEnEdicion) => {
  const { labor, variante } = formas.get(formaDeLaborId)!;
  return variante ? `${labor} ${variante}` : labor;
};

/** Las labores por hora con alguien sin sus horas: impiden guardar. */
export const sinHoras = (dia: DiaEnEdicion, formas: Formas): TarjetaEnEdicion[] =>
  dia.tarjetas.filter(
    (t) => formas.get(t.formaDeLaborId)?.forma === 'hora' && t.renglones.some((r) => comoNumero(r.horas) === null),
  );

export function textoDeLasHoras(dia: DiaEnEdicion, formas: Formas): string | null {
  const nombres = [...new Set(sinHoras(dia, formas).map((t) => nombreDeLabor(formas, t)))];
  return nombres.length ? `Faltan las horas de ${enLista(nombres)}.` : null;
}

/** A dónde lleva «Poner las horas»: solo cuando las horas son lo que impide guardar. */
export function destinoDeLasHoras(impide: string | null, dia: DiaEnEdicion, formas: Formas) {
  const [primera] = sinHoras(dia, formas);
  return primera && impide === textoDeLasHoras(dia, formas) ? { clave: primera.clave } : null;
}

function faltaLaCantidad(tarjeta: TarjetaEnEdicion): boolean {
  if (!tarjeta.renglones.length) return false;
  if (tarjeta.modo === 'total_del_grupo') return comoNumero(tarjeta.total) === null;
  return tarjeta.renglones.some((r) => comoNumero(r.cantidad) === null);
}

const hayNumerosMalEscritos = (dia: DiaEnEdicion): boolean =>
  dia.personas.some((p) => malEscrito(p.horasExtra)) ||
  dia.tarjetas.some((t) => [t.total, ...t.renglones.flatMap((r) => [r.cantidad, r.horas])].some(malEscrito));

/** Las cantidades en blanco se pueden guardar, pero se dice antes: detienen la planilla después. */
export function textoDeLasCantidades(dia: DiaEnEdicion, formas: Formas): string | null {
  // Con un número mal escrito manda «Revise los números»: decir que se puede guardar lo contradiría.
  if (dia.nadieTrabajo || hayNumerosMalEscritos(dia)) return null;
  const faltan = dia.tarjetas.flatMap((t) => {
    const forma = formas.get(t.formaDeLaborId);
    if (forma?.forma !== 'destajo' || !faltaLaCantidad(t)) return [];
    const unidad = enPlural(forma.unidad ?? 'tarea', 2);
    return [`${/as$/i.test(unidad) ? 'cuántas' : 'cuántos'} ${unidad} en ${nombreDeLabor(formas, t)}`];
  });
  return faltan.length ? `Falta ${enLista(faltan)}. Puede guardar y completarlo después.` : null;
}
