import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { MEDIOS_DE_SISTEMA, MedioDePago } from '../../../dominio/medio-de-pago.js';
import type { DependenciasDeMediosDePago } from './dependencias-de-medios-de-pago.js';

/**
 * Deja en la empresa los cuatro medios de sistema la primera vez que se necesitan (semilla perezosa, §9.2). Corre
 * dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarMediosDePago {
  constructor(private readonly dependencias: Pick<DependenciasDeMediosDePago, 'repositorio'>) {}

  async ejecutar(operador: Operador): Promise<void> {
    const { repositorio } = this.dependencias;
    if (await repositorio.haySembrados()) return;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    await repositorio.sembrar(
      MEDIOS_DE_SISTEMA.map(({ claveDeSistema, ...datos }) => MedioDePago.crear(empresaId, datos, claveDeSistema)),
    );
  }
}
