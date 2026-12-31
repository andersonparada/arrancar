/**
 * Una nota rebaja lo que consumió su documento, que conserva su momento de registro. Si ese documento no está, rebaja lo
 * de su mismo mes y destino, de lo último registrado a lo primero; lo que no alcance se descarta.
 */
import type { HechoQueConsume } from './previsto.js';

const destinoDe = ({ medidas, conceptoId, cuentaId }: HechoQueConsume) =>
  `${medidas.join()}|${conceptoId ?? ''}|${cuentaId ?? ''}`;

const masNuevoPrimero = (a: HechoQueConsume, b: HechoQueConsume) =>
  b.registradoEn.localeCompare(a.registradoEn) || b.id.localeCompare(a.id);

function rebajar(hechos: readonly HechoQueConsume[], nota: HechoQueConsume): void {
  const delDestino = hechos.filter((hecho) => destinoDe(hecho) === destinoDe(nota)).sort(masNuevoPrimero);
  const suyos = delDestino.filter((hecho) => !!nota.corrigeId && hecho.documentoId === nota.corrigeId);
  let falta = -nota.centavos;
  for (const hecho of [...suyos, ...delDestino.filter(({ mes }) => mes === nota.mes)]) {
    const quitado = Math.min(hecho.centavos, falta);
    hecho.centavos -= quitado;
    falta -= quitado;
  }
}

export function descontarNotas(hechos: readonly HechoQueConsume[]): HechoQueConsume[] {
  const cargos = hechos.filter(({ centavos }) => centavos > 0).map((hecho) => ({ ...hecho }));
  const notas = hechos.filter(({ centavos }) => centavos < 0).sort((a, b) => masNuevoPrimero(b, a));
  for (const nota of notas) rebajar(cargos, nota);
  return cargos.filter(({ centavos }) => centavos > 0);
}
