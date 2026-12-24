import type { Operador } from '../../../../compartido/aplicacion/operador.js';
import type { DependenciasDeDuenos } from './dependencias-de-duenos.js';
import { operadorEnLaEmpresa, type EmpresaAdministrada } from './empresa-administrada.js';

/** Para soporte: los dueños vigentes de una empresa y a quién más se puede nombrar. */
export class ListarDuenos {
  constructor(private readonly dependencias: DependenciasDeDuenos) {}

  async ejecutar(soporte: Operador, empresa: EmpresaAdministrada) {
    const { unidadDeTrabajo, repositorio, empresas } = this.dependencias;
    const operador = await operadorEnLaEmpresa(empresas, soporte, empresa);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const duenos = await repositorio.vigentes(empresa.empresaId);
      const nombrados = new Set(duenos.map(({ usuarioId }) => usuarioId));
      const candidatos = await repositorio.candidatos(empresa.empresaId);
      return { duenos, candidatos: candidatos.filter(({ id }) => !nombrados.has(id)) };
    });
  }
}
