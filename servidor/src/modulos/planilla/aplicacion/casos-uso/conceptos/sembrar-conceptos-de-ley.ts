import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Concepto } from '../../../dominio/concepto.js';
import { conceptosDeLeyFaltantes } from '../../../dominio/conceptos-de-ley-faltantes.js';
import { CONCEPTOS_DE_LEY } from '../../../dominio/conceptos-de-ley.js';
import type { RepositorioConceptos } from '../../puertos/repositorio-conceptos.js';

/**
 * Da a la empresa los conceptos de ley, sin repetir los que ya tiene (siembra perezosa e idempotente: la primera vez
 * que se usan los conceptos o que se calcula una planilla, y de nuevo si un paso posterior suma otro concepto de ley).
 * Los que la empresa renombró o inactivó no se tocan.
 *
 * Corre dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarConceptosDeLey {
  constructor(private readonly repositorio: RepositorioConceptos) {}

  async ejecutar(operador: Operador): Promise<void> {
    if ((await this.repositorio.contarDeSistema()) >= CONCEPTOS_DE_LEY.length) return;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const faltantes = conceptosDeLeyFaltantes(await this.repositorio.identidades());
    await this.repositorio.sembrar(
      faltantes.map(({ claveDeSistema, datos }) => Concepto.crearDeSistema(empresaId, claveDeSistema, datos)),
    );
  }
}
