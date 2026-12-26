import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import type { DiaEnEdicion } from './tipos-del-dia';

/**
 * La causa que comparten dos o más vuelve a ser la de todos, para que se vea marcada y se pueda cambiar de un toque. La de
 * una sola persona se queda en su fila, como se contestó; y en un día corto, «se fue antes» es de cada quien.
 */
export function conCausaComun(dia: DiaEnEdicion, horasDelDiaCorto?: string | null): DiaEnEdicion {
  const causas = dia.personas.flatMap((p) => p.causa ?? []);
  const veces = (causa: api.CausaDelDiaIncompleto) => causas.filter((c) => c === causa).length;
  const paraTodos = causas.filter((c) => veces(c) > 1 && !(horasDelDiaCorto && c === 'acordado'));
  const causaComun = paraTodos.sort((a, b) => veces(b) - veces(a))[0] ?? null;
  const personas = dia.personas.map((p) => (p.causa === causaComun ? { ...p, causa: null } : p));
  return { ...dia, causaComun, personas };
}
