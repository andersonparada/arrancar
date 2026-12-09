import { CicloConAsociadosAbiertos } from '../../../dominio/errores-de-ciclos.js';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';

/**
 * Un ciclo principal no se anula ni pierde parcelas o área mientras tenga ciclos asociados abiertos sobre ellas: el
 * asociado no suma área (`diseno-cultivos.md` §3.3) y la parcela liberada se podría sembrar entera otra vez.
 * @throws CicloConAsociadosAbiertos si algún asociado abierto ya no cabe en lo que le queda al principal.
 */
export async function comprobarAsociadosDelPrincipal(
  referencias: Pick<ReferenciasDeSiembras, 'asociadosAbiertosDe'>,
  { cicloId, parcelas }: { cicloId: string; parcelas: ReadonlyArray<{ parcelaId: string; areaCentesimas: number }> },
): Promise<void> {
  for (const asociado of await referencias.asociadosAbiertosDe(cicloId)) {
    const noCabe = asociado.parcelas.some((suya) => {
      const delPrincipal = parcelas.find((p) => p.parcelaId === suya.parcelaId);
      return !delPrincipal || suya.areaCentesimas > delPrincipal.areaCentesimas;
    });
    if (noCabe) throw new CicloConAsociadosAbiertos(asociado.codigo);
  }
}
