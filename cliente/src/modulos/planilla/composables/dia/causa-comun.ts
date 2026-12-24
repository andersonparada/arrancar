import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import type { DiaEnEdicion } from './tipos-del-dia';

/** La causa más repetida vuelve a ser la de todos, para que se vea marcada y se pueda cambiar de un toque. */
export function conCausaComun(dia: DiaEnEdicion): DiaEnEdicion {
  const causas = dia.personas.flatMap((p) => p.causa ?? []);
  const veces = (causa: api.CausaDelDiaIncompleto) => causas.filter((c) => c === causa).length;
  const causaComun = [...causas].sort((a, b) => veces(b) - veces(a))[0] ?? null;
  const personas = dia.personas.map((p) => (p.causa === causaComun ? { ...p, causa: null } : p));
  return { ...dia, causaComun, personas };
}
