import { presentes, tarjetasDe, type DiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';
import type { Formas } from './reglas-del-dia';

const enOtras = (dia: DiaEnEdicion, ref: string, tarjeta: TarjetaEnEdicion) =>
  tarjetasDe(dia, ref).filter((t) => t.clave !== tarjeta.clave);

/** El orden con que se abre una labor: quien no tiene otra labor y después los demás, cada grupo como en la lista. */
export function ordenAlAbrir(dia: DiaEnEdicion, tarjeta: TarjetaEnEdicion): string[] {
  const vinieron = presentes(dia);
  const libres = vinieron.filter((p) => !enOtras(dia, p.ref, tarjeta).length);
  const ocupados = vinieron.filter((p) => enOtras(dia, p.ref, tarjeta).length);
  return [...libres, ...ocupados].map((p) => p.ref);
}

/** «también en Limpia», para saber dónde más está la persona. */
export function otrasLaboresDe(
  dia: DiaEnEdicion,
  { ref, tarjeta, formas }: { ref: string; tarjeta: TarjetaEnEdicion; formas: Formas },
): string {
  const nombres = enOtras(dia, ref, tarjeta).map((t) => formas.get(t.formaDeLaborId)?.labor);
  return nombres.length ? `también en ${nombres.join(', ')}` : '';
}
