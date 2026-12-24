import { RecursoNoEncontrado } from '../../../../compartido/aplicacion/errores.js';
import type { Operador } from '../../../../compartido/aplicacion/operador.js';
import { RECURSO_DE_DUENOS, type DependenciasDeDuenos } from './dependencias-de-duenos.js';
import { operadorEnLaEmpresa, type EmpresaAdministrada } from './empresa-administrada.js';

export interface Retiro extends EmpresaAdministrada {
  duenoId: string;
  motivo: string;
}

/** Soporte retira el nombramiento; la fila queda, con quién, cuándo y por qué. */
export class RetirarDueno {
  constructor(private readonly dependencias: DependenciasDeDuenos) {}

  /** @throws RecursoNoEncontrado si no es un nombramiento vigente de esa empresa. */
  async ejecutar(soporte: Operador, { duenoId, motivo, ...empresa }: Retiro): Promise<void> {
    const { unidadDeTrabajo, repositorio, empresas, auditoria } = this.dependencias;
    const operador = await operadorEnLaEmpresa(empresas, soporte, empresa);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const dueno = (await repositorio.vigentes(empresa.empresaId)).find(({ id }) => id === duenoId);
      if (!dueno) throw new RecursoNoEncontrado('El nombramiento');
      await repositorio.retirar(duenoId, { motivo, retiradoPor: operador.usuarioId });
      await auditoria.registrar({
        recurso: RECURSO_DE_DUENOS,
        registroId: duenoId,
        accion: 'quitar',
        anterior: dueno,
        motivo,
      });
    });
  }
}
